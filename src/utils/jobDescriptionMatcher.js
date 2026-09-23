/**
 * Deterministic Job Description Matcher
 * 
 * Compares a CanonicalResume against a structured JobDescription.
 * 
 * Rules:
 * - Deterministic facts are calculated objectively without AI intervention.
 * - Missing keywords != missing skills != missing qualifications / experience gaps.
 * - Discovers evidence across canonical resume sections (skills, experience, projects, education, summary).
 * - Identifies partial / semantic matches (e.g. REST API vs HTTP APIs).
 * - Analyzes total professional experience duration.
 */

import { parseJobDescription, resolveTechAlias } from './jobDescriptionParser.js';
import { calculateJobMatchScore } from './jobMatchScoring.js';
import { createJobMatchResult } from '../models/jobMatch.js';

/**
 * Related technology and concept clusters for partial semantic match detection.
 */
const SEMANTIC_RELATION_CLUSTERS = [
  {
    canonical: 'rest_api',
    relatedTerms: ['http api', 'http apis', 'web api', 'web apis', 'endpoints', 'backend services', 'json api']
  },
  {
    canonical: 'docker',
    relatedTerms: ['container', 'containers', 'containerized', 'containerization']
  },
  {
    canonical: 'kubernetes',
    relatedTerms: ['k8s', 'orchestration', 'helm', 'kubectl']
  },
  {
    canonical: 'cicd',
    relatedTerms: ['pipeline', 'pipelines', 'continuous delivery', 'continuous deployment', 'github actions', 'jenkins', 'gitlab ci']
  },
  {
    canonical: 'microservices',
    relatedTerms: ['distributed systems', 'service-oriented', 'event-driven', 'micro-service']
  },
  {
    canonical: 'aws',
    relatedTerms: ['cloud infrastructure', 'ec2', 's3', 'lambda', 'cloudformation', 'dynamodb']
  }
];

/**
 * Estimates total years of professional experience from canonical experience entries.
 * 
 * @param {Array<Object>} experienceEntries
 * @returns {number} Estimated years rounded to one decimal
 */
export function calculateTotalExperienceYears(experienceEntries) {
  if (!Array.isArray(experienceEntries) || experienceEntries.length === 0) {
    return 0;
  }

  const currentYear = new Date().getFullYear();
  let totalMonths = 0;

  for (const exp of experienceEntries) {
    if (!exp || typeof exp !== 'object') continue;
    let startYear = null;
    let endYear = null;

    // Parse start date (e.g. "2020", "Jan 2021", "2021-06")
    const startMatch = (exp.startDate || '').match(/\b(20\d\d|19\d\d)\b/);
    if (startMatch) {
      startYear = parseInt(startMatch[1], 10);
    }

    // Parse end date
    if (exp.isCurrent || /present|current/i.test(exp.endDate || '')) {
      endYear = currentYear;
    } else {
      const endMatch = (exp.endDate || '').match(/\b(20\d\d|19\d\d)\b/);
      if (endMatch) {
        endYear = parseInt(endMatch[1], 10);
      }
    }

    if (startYear !== null && endYear !== null && endYear >= startYear) {
      const diffYears = endYear - startYear;
      // Minimum 6 months (0.5 year) per listed role if same year
      totalMonths += Math.max(6, (diffYears === 0 ? 0.5 : diffYears) * 12);
    } else if (startYear !== null) {
      // Default to 1 year if only start year is known
      totalMonths += 12;
    }
  }

  const years = totalMonths / 12;
  return Math.round(years * 10) / 10;
}

/**
 * Normalizes a string for lenient keyword searching.
 */
function normalizeForSearch(str) {
  if (!str || typeof str !== 'string') return '';
  return str.toLowerCase().replace(/[^a-z0-9#+.]/g, ' ').replace(/\s+/g, ' ');
}

/**
 * Matches a CanonicalResume against a JobDescription deterministically.
 * 
 * @param {Object} canonicalResume - The source-of-truth canonical resume
 * @param {Object|string} jobDescription - Structured JobDescription or raw text
 * @returns {Object} JobMatchResult
 */
export function matchJobDescription(canonicalResume, jobDescription) {
  const structuredJd = typeof jobDescription === 'string'
    ? parseJobDescription(jobDescription)
    : (jobDescription || parseJobDescription(''));

  if (!canonicalResume || typeof canonicalResume !== 'object') {
    return createJobMatchResult({
      warnings: ['A valid canonical resume is required for matching.']
    });
  }

  const matchedSkills = [];
  const missingSkills = [];
  const partialMatches = [];
  const matchedKeywords = [];
  const missingKeywords = [];

  // Build searchable indexes of resume content
  const resumeSkillsList = [];
  (canonicalResume.skills || []).forEach((cat) => {
    if (!cat || typeof cat !== 'object') return;
    (cat.skills || []).forEach((s) => {
      const name = typeof s === 'string' ? s : (s?.name || '');
      if (name) {
        resumeSkillsList.push({
          rawName: name,
          canonicalName: resolveTechAlias(name),
          category: cat.category || 'General'
        });
      }
    });
  });

  // Extract all text snippets with location evidence
  const textEvidence = [];

  // 1. Experience bullets
  (canonicalResume.experience || []).forEach((exp) => {
    if (!exp || typeof exp !== 'object') return;
    const roleContext = `${exp.position || exp.role || 'Position'}${exp.company ? ` at ${exp.company}` : ''}`;
    (exp.bullets || []).forEach((b) => {
      if (!b) return;
      const bText = typeof b === 'string' ? b : (b.text || '');
      if (!bText) return;
      textEvidence.push({
        text: bText,
        normalized: normalizeForSearch(bText),
        section: 'experience',
        entityId: exp.id,
        bulletId: b.id || '',
        context: `Experience → ${roleContext}`
      });
    });
  });

  // 2. Projects
  (canonicalResume.projects || []).forEach((proj) => {
    if (!proj || typeof proj !== 'object') return;
    const projContext = `Project → ${proj.name || 'Project'}`;
    (proj.bullets || []).forEach((b) => {
      if (!b) return;
      const bText = typeof b === 'string' ? b : (b.text || '');
      if (!bText) return;
      textEvidence.push({
        text: bText,
        normalized: normalizeForSearch(bText),
        section: 'projects',
        entityId: proj.id,
        bulletId: b.id || '',
        context: projContext
      });
    });
  });

  // 3. Summary
  const summaryText = typeof canonicalResume.summary === 'string'
    ? canonicalResume.summary
    : (canonicalResume.summary?.text || '');

  if (summaryText) {
    textEvidence.push({
      text: summaryText,
      normalized: normalizeForSearch(summaryText),
      section: 'summary',
      context: 'Professional Summary'
    });
  }

  // --- Step 1: Evaluate Skills ---
  const evaluatedSkillNames = new Set();

  (structuredJd.skills || []).forEach((jdSkill) => {
    const canonicalJdSkill = resolveTechAlias(jdSkill.name);
    if (evaluatedSkillNames.has(canonicalJdSkill)) return;
    evaluatedSkillNames.add(canonicalJdSkill);

    let matchFound = false;

    // Check resume skills list
    const foundInSkills = resumeSkillsList.find((rs) => rs.canonicalName === canonicalJdSkill);
    if (foundInSkills) {
      matchedSkills.push({
        name: jdSkill.name,
        canonicalName: canonicalJdSkill,
        category: foundInSkills.category,
        evidence: {
          section: 'skills',
          context: `Skills Section (${foundInSkills.category})`
        }
      });
      matchFound = true;
    } else {
      // Check resume text evidence (experience/project bullets)
      const escapedSkill = canonicalJdSkill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const skillRegex = new RegExp(`(?:^|\\s)${escapedSkill}(?:$|\\s)`, 'i');

      const foundInText = textEvidence.find((ev) => skillRegex.test(ev.normalized));
      if (foundInText) {
        matchedSkills.push({
          name: jdSkill.name,
          canonicalName: canonicalJdSkill,
          category: 'Experience Evidence',
          evidence: {
            section: foundInText.section,
            entityId: foundInText.entityId,
            bulletId: foundInText.bulletId,
            context: foundInText.context,
            matchedSnippet: foundInText.text
          }
        });
        matchFound = true;
      }
    }

    // If not directly matched, test for partial semantic relation
    if (!matchFound) {
      const cluster = SEMANTIC_RELATION_CLUSTERS.find((c) => c.canonical === canonicalJdSkill);
      let partialFound = false;

      if (cluster) {
        for (const term of cluster.relatedTerms) {
          const termRegex = new RegExp(`(?:^|\\s)${term}(?:$|\\s)`, 'i');
          const relatedEvidence = textEvidence.find((ev) => termRegex.test(ev.normalized));
          if (relatedEvidence) {
            partialMatches.push({
              jdRequirement: jdSkill.name,
              resumeEvidence: relatedEvidence.text,
              context: relatedEvidence.context,
              reason: `Resume mentions "${term}", demonstrates related competency without the exact keyword.`
            });
            partialFound = true;
            break;
          }
        }
      }

      if (!partialFound) {
        missingSkills.push({
          name: jdSkill.name,
          required: jdSkill.required !== false
        });
      }
    }
  });

  // --- Step 2: Evaluate General Keywords ---
  (structuredJd.keywords || []).forEach((kw) => {
    const escaped = kw.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`, 'i');
    const found = textEvidence.some((ev) => regex.test(ev.normalized));
    if (found) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  });

  // --- Step 3: Experience Duration Analysis ---
  const actualYears = calculateTotalExperienceYears(canonicalResume.experience);
  const requiredYears = structuredJd.experienceRequirements?.minYears || 0;
  const experienceMet = requiredYears === 0 || actualYears >= requiredYears;
  const gapYears = Math.max(0, Math.round((requiredYears - actualYears) * 10) / 10);

  let experienceDetails = `Resume reflects ~${actualYears} year(s) of professional experience.`;
  if (requiredYears > 0) {
    if (experienceMet) {
      experienceDetails = `Meets or exceeds the ${requiredYears}+ years experience requirement (${actualYears} yrs demonstrated).`;
    } else {
      experienceDetails = `Potential experience gap: Position specifies ${requiredYears}+ years; resume reflects ~${actualYears} year(s).`;
    }
  }

  // --- Step 4: Education Requirement Analysis ---
  const requiredDegree = structuredJd.educationRequirements?.degreeLevel || '';
  const candidateDegrees = (canonicalResume.education || [])
    .filter(e => e && typeof e === 'object')
    .map((e) => [e.degree, e.field].filter(Boolean).join(' in '))
    .filter(Boolean);

  let educationMet = true;
  if (requiredDegree) {
    const normReq = requiredDegree.toLowerCase();
    educationMet = candidateDegrees.some((d) => d.toLowerCase().includes(normReq));
  }

  // --- Step 5: Qualifications Count ---
  const totalQualificationsCount = (structuredJd.requiredQualifications || []).length;
  // A qualification is considered met if at least one of its key tokens or phrases aligns
  let matchedQualificationsCount = 0;
  (structuredJd.requiredQualifications || []).forEach((req) => {
    const reqTokens = normalizeForSearch(req.text).split(/\s+/).filter((w) => w.length > 4);
    const hasOverlap = reqTokens.some((tok) => textEvidence.some((ev) => ev.normalized.includes(tok)));
    if (hasOverlap) {
      matchedQualificationsCount += 1;
    }
  });

  // --- Step 6: Deterministic Scoring ---
  const scoreResult = calculateJobMatchScore({
    matchedSkillsCount: matchedSkills.length,
    totalSkillsCount: matchedSkills.length + missingSkills.length + partialMatches.length,
    partialSkillsCount: partialMatches.length,
    candidateYears: actualYears,
    requiredYears,
    matchedQualificationsCount,
    totalQualificationsCount,
    matchedKeywordsCount: matchedKeywords.length,
    totalKeywordsCount: matchedKeywords.length + missingKeywords.length
  });

  return createJobMatchResult({
    overallScore: scoreResult.overallScore,
    coverage: scoreResult.coverage,
    matchedSkills,
    missingSkills,
    partialMatches,
    matchedKeywords,
    missingKeywords,
    experienceAnalysis: {
      requiredYears,
      actualYears,
      met: experienceMet,
      gapYears,
      details: experienceDetails
    },
    educationAnalysis: {
      requiredDegree,
      candidateDegrees,
      met: educationMet
    },
    metadata: {
      breakdown: scoreResult.breakdown,
      calculatedAt: new Date().toISOString()
    }
  });
}
