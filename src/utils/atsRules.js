/**
 * Deterministic ATS Rules Engine (Batch 9)
 * 
 * Inspects CanonicalResume data deterministically for common ATS parsing, structure,
 * contact, skills, experience, bullet quality, and formatting risks.
 */

import {
  createAtsFinding,
  ATS_CATEGORIES,
  ATS_SEVERITIES
} from '../models/atsAnalysis.js';
import { resolveTechAlias } from './jobDescriptionParser.js';

/**
 * Common weak phrases that reduce bullet impact.
 */
export const ATS_WEAK_PHRASES = [
  'responsible for',
  'worked on',
  'helped with',
  'assisted with',
  'assisted in',
  'handled',
  'in charge of',
  'duties included',
  'participated in',
  'tasked with',
  'involved in',
  'attempted to',
  'served as'
];

/**
 * Regex for detecting quantifiable metrics (percentages, dollar amounts, scale metrics).
 */
export const METRIC_REGEX = /\d+(?:[.,]\d+)?%|\$\s*\d+(?:[.,]\d+)?[kKmMbB]?|\b\d+\s*(?:\+|x|X|k|K|M|million|users|teams|clients|projects|ms|sec|seconds|hours)?\b/;

/**
 * Validates structure and section detectability of canonical resume.
 * 
 * @param {Object} canonicalResume
 * @returns {Array<Object>} List of ATS findings
 */
export function checkStructureRules(canonicalResume) {
  const findings = [];
  if (!canonicalResume || typeof canonicalResume !== 'object') {
    findings.push(
      createAtsFinding({
        id: 'struct-missing-resume',
        category: ATS_CATEGORIES.STRUCTURE,
        severity: ATS_SEVERITIES.ERROR,
        title: 'Missing Resume Data',
        message: 'No structured resume data was provided for ATS analysis.',
        ruleId: 'missing_resume_data'
      })
    );
    return findings;
  }

  // 1. Core Sections Check (At least Experience or Education + Skills should be present)
  const hasExperience = Array.isArray(canonicalResume.experience) && canonicalResume.experience.length > 0;
  const hasEducation = Array.isArray(canonicalResume.education) && canonicalResume.education.length > 0;
  const hasSkills = Array.isArray(canonicalResume.skills) && canonicalResume.skills.length > 0;

  if (!hasExperience && !hasEducation) {
    findings.push(
      createAtsFinding({
        id: 'struct-core-sections-missing',
        category: ATS_CATEGORIES.STRUCTURE,
        severity: ATS_SEVERITIES.ERROR,
        title: 'Missing Core Experience & Education',
        message: 'The resume does not contain recognizable Experience or Education entries.',
        suggestion: 'Add at least one professional experience role or education entry.',
        ruleId: 'missing_core_sections'
      })
    );
  }

  if (!hasSkills) {
    findings.push(
      createAtsFinding({
        id: 'struct-skills-section-missing',
        category: ATS_CATEGORIES.STRUCTURE,
        severity: ATS_SEVERITIES.WARNING,
        title: 'Skills Section Not Detected',
        message: 'No dedicated skills section was detected. ATS parsers strongly favor a structured skills list.',
        suggestion: 'Add a dedicated Skills section categorizing technical and professional competencies.',
        ruleId: 'missing_skills_section'
      })
    );
  }

  // 2. Empty declared sections
  if (Array.isArray(canonicalResume.experience) && canonicalResume.experience.length === 0) {
    findings.push(
      createAtsFinding({
        id: 'struct-empty-experience',
        category: ATS_CATEGORIES.STRUCTURE,
        severity: ATS_SEVERITIES.INFO,
        title: 'Empty Experience Section',
        message: 'Experience section is declared but contains 0 entries.',
        ruleId: 'empty_experience_section'
      })
    );
  }

  return findings;
}

/**
 * Validates contact information and link formats.
 * 
 * @param {Object} canonicalResume
 * @returns {Array<Object>} List of ATS findings
 */
export function checkContactRules(canonicalResume) {
  const findings = [];
  const basics = canonicalResume?.basics || {};

  // 1. Candidate Name
  const name = typeof basics.name === 'string' ? basics.name.trim() : '';
  if (!name) {
    findings.push(
      createAtsFinding({
        id: 'contact-missing-name',
        category: ATS_CATEGORIES.CONTACT,
        severity: ATS_SEVERITIES.ERROR,
        title: 'Missing Candidate Name',
        message: 'The resume does not contain an identifiable candidate name at the top.',
        suggestion: 'Add your full name prominently at the top of your resume.',
        ruleId: 'missing_name'
      })
    );
  }

  // 2. Email Address
  const email = typeof basics.email === 'string' ? basics.email.trim() : '';
  if (!email) {
    findings.push(
      createAtsFinding({
        id: 'contact-missing-email',
        category: ATS_CATEGORIES.CONTACT,
        severity: ATS_SEVERITIES.WARNING,
        title: 'Missing Email Address',
        message: 'No contact email address was found in the header.',
        suggestion: 'Include a professional email address for recruiter contact.',
        ruleId: 'missing_email'
      })
    );
  } else {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email)) {
      findings.push(
        createAtsFinding({
          id: 'contact-invalid-email',
          category: ATS_CATEGORIES.CONTACT,
          severity: ATS_SEVERITIES.WARNING,
          title: 'Potentially Malformed Email',
          message: `The email address "${email}" does not appear to follow standard RFC formatting.`,
          evidence: email,
          suggestion: 'Ensure the email address is formatted correctly (e.g., name@example.com).',
          ruleId: 'malformed_email'
        })
      );
    }
  }

  // 3. Phone Number
  const phone = typeof basics.phone === 'string' ? basics.phone.trim() : '';
  if (!phone) {
    findings.push(
      createAtsFinding({
        id: 'contact-missing-phone',
        category: ATS_CATEGORIES.CONTACT,
        severity: ATS_SEVERITIES.WARNING,
        title: 'Missing Phone Number',
        message: 'No telephone number was identified in the contact header.',
        suggestion: 'Add a contact phone number with country/area code.',
        ruleId: 'missing_phone'
      })
    );
  } else {
    // Basic phone validity (at least 7 digits, allowed punctuation)
    const digitsCount = (phone.match(/\d/g) || []).length;
    if (digitsCount < 7 || digitsCount > 15) {
      findings.push(
        createAtsFinding({
          id: 'contact-invalid-phone',
          category: ATS_CATEGORIES.CONTACT,
          severity: ATS_SEVERITIES.WARNING,
          title: 'Suspicious Phone Number Format',
          message: `The phone number "${phone}" contains unusual digit counts (${digitsCount} digits).`,
          evidence: phone,
          suggestion: 'Format your phone number using standard conventions (e.g. +1 (555) 012-3456).',
          ruleId: 'suspicious_phone'
        })
      );
    }
  }

  // 4. Location
  const location = typeof basics.location === 'string'
    ? basics.location.trim()
    : (basics.location?.raw || [basics.location?.city, basics.location?.state, basics.location?.country].filter(Boolean).join(', ') || '').trim();
  if (!location) {
    findings.push(
      createAtsFinding({
        id: 'contact-missing-location',
        category: ATS_CATEGORIES.CONTACT,
        severity: ATS_SEVERITIES.INFO,
        title: 'Location Not Specified',
        message: 'No geographic location (City, State/Country) was detected in the header.',
        suggestion: 'Adding your City and State/Country helps location-filtered ATS queries.',
        ruleId: 'missing_location'
      })
    );
  }

  // 5. Links Validation (LinkedIn, GitHub, Portfolio)
  const links = [
    ...(Array.isArray(basics.links) ? basics.links : []),
    ...(Array.isArray(basics.otherLinks) ? basics.otherLinks : []),
    basics.website,
    basics.linkedin,
    basics.github
  ].filter(Boolean);
  links.forEach((link, idx) => {
    const url = typeof link === 'string' ? link : (link?.url || '');
    if (url) {
      const cleanUrl = url.trim();
      const isValidScheme = /^https?:\/\//i.test(cleanUrl) || /^(?:linkedin\.com|github\.com|[\w-]+\.[\w.-]+)/i.test(cleanUrl);
      if (!isValidScheme || /\s/.test(cleanUrl)) {
        findings.push(
          createAtsFinding({
            id: `contact-malformed-url-${idx}`,
            category: ATS_CATEGORIES.CONTACT,
            severity: ATS_SEVERITIES.WARNING,
            title: 'Malformed Hyperlink URL',
            message: `The URL "${cleanUrl}" appears to be malformed or contains invalid whitespace.`,
            evidence: cleanUrl,
            suggestion: 'Ensure links use clean http:// or https:// formats without spaces.',
            ruleId: 'malformed_url'
          })
        );
      }
    }
  });

  return findings;
}

/**
 * Validates skills presentation, duplicates, and malformed items.
 * 
 * @param {Object} canonicalResume
 * @returns {Array<Object>} List of ATS findings
 */
export function checkSkillsRules(canonicalResume) {
  const findings = [];
  const skillsCategories = Array.isArray(canonicalResume?.skills) ? canonicalResume.skills : [];

  const seenAliases = new Map(); // canonicalAlias -> { original, categoryId }
  let totalSkillsCount = 0;

  skillsCategories.forEach((cat) => {
    if (!cat || typeof cat !== 'object') return;
    const list = Array.isArray(cat.skills) ? cat.skills : [];
    list.forEach((skillItem) => {
      totalSkillsCount++;
      const rawName = typeof skillItem === 'string' ? skillItem : (skillItem?.name || '');
      const trimmed = rawName.trim();

      // Empty skill
      if (!trimmed) {
        findings.push(
          createAtsFinding({
            category: ATS_CATEGORIES.CONTENT,
            severity: ATS_SEVERITIES.WARNING,
            title: 'Empty Skill Entry',
            message: 'An empty skill entry was found in the skills section.',
            section: 'skills',
            entityId: cat.id,
            suggestion: 'Remove blank skill entries.',
            ruleId: 'empty_skill'
          })
        );
        return;
      }

      // Suspiciously long skill entry (e.g. sentences pasted into skills)
      if (trimmed.length > 40 || trimmed.split(/\s+/).length > 6) {
        findings.push(
          createAtsFinding({
            category: ATS_CATEGORIES.CONTENT,
            severity: ATS_SEVERITIES.WARNING,
            title: 'Suspiciously Long Skill Entry',
            message: `Skill "${trimmed.slice(0, 30)}..." is over 40 characters or contains multiple words. Skills should be discrete keywords.`,
            evidence: trimmed,
            section: 'skills',
            entityId: cat.id,
            suggestion: 'Split multi-concept entries into individual concise skills.',
            ruleId: 'long_skill_entry'
          })
        );
      }

      // Duplicate skill detection (alias-aware)
      const canonicalAlias = resolveTechAlias(trimmed);
      if (seenAliases.has(canonicalAlias)) {
        const prior = seenAliases.get(canonicalAlias);
        findings.push(
          createAtsFinding({
            category: ATS_CATEGORIES.CONTENT,
            severity: ATS_SEVERITIES.WARNING,
            title: 'Duplicate Skill Entry',
            message: `"${trimmed}" appears to be a duplicate of "${prior.original}".`,
            evidence: `Found "${trimmed}" and "${prior.original}"`,
            section: 'skills',
            entityId: cat.id,
            suggestion: 'Consolidate duplicate skills to save space.',
            ruleId: 'duplicate_skill'
          })
        );
      } else {
        seenAliases.set(canonicalAlias, { original: trimmed, categoryId: cat.id });
      }
    });
  });

  if (skillsCategories.length > 0 && totalSkillsCount < 3) {
    findings.push(
      createAtsFinding({
        category: ATS_CATEGORIES.CONTENT,
        severity: ATS_SEVERITIES.INFO,
        title: 'Low Skill Count',
        message: `Only ${totalSkillsCount} skill(s) detected. Aim for at least 6-12 relevant technical and domain skills.`,
        section: 'skills',
        suggestion: 'Add core tools, frameworks, and domain competencies relevant to your target roles.',
        ruleId: 'low_skill_count'
      })
    );
  }

  return findings;
}

/**
 * Validates experience entries and bullet quality (weak verbs, length, measurable outcomes).
 * 
 * @param {Object} canonicalResume
 * @returns {Array<Object>} List of ATS findings
 */
export function checkExperienceRules(canonicalResume) {
  const findings = [];
  const experiences = Array.isArray(canonicalResume?.experience) ? canonicalResume.experience : [];

  const seenBulletTexts = new Map(); // normalizedText -> { entityId, bulletId }

  experiences.forEach((exp, expIdx) => {
    if (!exp || typeof exp !== 'object') return;
    const role = exp.position || exp.role || '';
    const company = exp.company || '';
    const start = exp.startDate || '';

    // 1. Missing Role / Title
    if (!role.trim()) {
      findings.push(
        createAtsFinding({
          category: ATS_CATEGORIES.EXPERIENCE,
          severity: ATS_SEVERITIES.WARNING,
          title: 'Missing Position Title',
          message: `Experience entry #${expIdx + 1} (${company || 'Unnamed Company'}) is missing a job title.`,
          section: 'experience',
          entityId: exp.id,
          suggestion: 'Provide a clear job title (e.g. Software Engineer, Product Manager).',
          ruleId: 'missing_job_title'
        })
      );
    }

    // 2. Missing Company Name
    if (!company.trim()) {
      findings.push(
        createAtsFinding({
          category: ATS_CATEGORIES.EXPERIENCE,
          severity: ATS_SEVERITIES.WARNING,
          title: 'Missing Company Name',
          message: `Experience entry #${expIdx + 1} (${role || 'Role'}) is missing an employer/organization name.`,
          section: 'experience',
          entityId: exp.id,
          suggestion: 'Include the organization or client name.',
          ruleId: 'missing_company_name'
        })
      );
    }

    // 3. Missing Dates
    if (!start.trim() && !exp.isCurrent) {
      findings.push(
        createAtsFinding({
          category: ATS_CATEGORIES.EXPERIENCE,
          severity: ATS_SEVERITIES.WARNING,
          title: 'Missing Employment Dates',
          message: `Experience entry at "${company || role}" lacks start/end dates. ATS systems calculate career duration from dates.`,
          section: 'experience',
          entityId: exp.id,
          suggestion: 'Add start and end dates (e.g., 2021 - 2024, or 2022 - Present).',
          ruleId: 'missing_experience_dates'
        })
      );
    }

    // 4. Bullet Checks
    const bullets = Array.isArray(exp.bullets) ? exp.bullets : [];
    if (bullets.length === 0) {
      findings.push(
        createAtsFinding({
          category: ATS_CATEGORIES.EXPERIENCE,
          severity: ATS_SEVERITIES.WARNING,
          title: 'No Bullet Points for Role',
          message: `The position "${role} at ${company}" has no bullet points describing accomplishments.`,
          section: 'experience',
          entityId: exp.id,
          suggestion: 'Add 2-4 impactful bullet points highlighting responsibilities and outcomes.',
          ruleId: 'empty_role_bullets'
        })
      );
    }

    bullets.forEach((bullet) => {
      const text = typeof bullet === 'string' ? bullet : (bullet?.text || '');
      const trimmed = text.trim();
      const bulletId = bullet?.id || '';

      // Empty bullet
      if (!trimmed) {
        findings.push(
          createAtsFinding({
            category: ATS_CATEGORIES.EXPERIENCE,
            severity: ATS_SEVERITIES.WARNING,
            title: 'Empty Bullet Point',
            message: 'An empty bullet point was detected under experience.',
            section: 'experience',
            entityId: exp.id,
            bulletId,
            suggestion: 'Remove blank bullet lines.',
            ruleId: 'empty_bullet'
          })
        );
        return;
      }

      // Very short bullet (<20 characters)
      if (trimmed.length < 20) {
        findings.push(
          createAtsFinding({
            category: ATS_CATEGORIES.EXPERIENCE,
            severity: ATS_SEVERITIES.INFO,
            title: 'Very Short Bullet Point',
            message: `Bullet "${trimmed}" is very brief (${trimmed.length} chars). Expanding scope and outcomes improves ATS relevance.`,
            evidence: trimmed,
            section: 'experience',
            entityId: exp.id,
            bulletId,
            suggestion: 'Expand the bullet with context, technologies used, or impact.',
            ruleId: 'very_short_bullet'
          })
        );
      }

      // Excessively long bullet (>300 characters)
      if (trimmed.length > 300) {
        findings.push(
          createAtsFinding({
            category: ATS_CATEGORIES.EXPERIENCE,
            severity: ATS_SEVERITIES.INFO,
            title: 'Excessively Long Bullet Point',
            message: `Bullet exceeds 300 characters (${trimmed.length} chars). Very long bullets can be truncated by some ATS parsers.`,
            evidence: `${trimmed.slice(0, 80)}...`,
            section: 'experience',
            entityId: exp.id,
            bulletId,
            suggestion: 'Split into two focused bullet points for better readability.',
            ruleId: 'excessively_long_bullet'
          })
        );
      }

      // Duplicate bullet check
      const normText = trimmed.toLowerCase();
      if (seenBulletTexts.has(normText)) {
        findings.push(
          createAtsFinding({
            category: ATS_CATEGORIES.EXPERIENCE,
            severity: ATS_SEVERITIES.WARNING,
            title: 'Duplicate Bullet Point',
            message: 'Identical bullet text repeated across experience entries.',
            evidence: trimmed,
            section: 'experience',
            entityId: exp.id,
            bulletId,
            suggestion: 'Ensure each bullet describes unique responsibilities or accomplishments.',
            ruleId: 'duplicate_bullet'
          })
        );
      } else {
        seenBulletTexts.set(normText, { entityId: exp.id, bulletId });
      }

      // Weak Action Verb Check
      const lower = trimmed.toLowerCase();
      for (const phrase of ATS_WEAK_PHRASES) {
        const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const weakRegex = new RegExp(`^${escaped}\\b|\\b${escaped}\\b`, 'i');
        if (weakRegex.test(lower)) {
          findings.push(
            createAtsFinding({
              category: ATS_CATEGORIES.EXPERIENCE,
              severity: ATS_SEVERITIES.INFO,
              title: 'Passive or Weak Action Verb',
              message: `Bullet uses passive phrasing "${phrase}". Starting with strong action verbs increases impact.`,
              evidence: trimmed,
              section: 'experience',
              entityId: exp.id,
              bulletId,
              suggestion: `Replace "${phrase}" with strong action verbs like "Spearheaded", "Engineered", "Optimized", or "Delivered".`,
              ruleId: 'weak_action_verb'
            })
          );
          break; // Flag once per bullet
        }
      }

      // Measurable Outcome / Metric Check (Opportunity, not error!)
      const hasMetric = METRIC_REGEX.test(trimmed);
      if (!hasMetric && trimmed.length >= 25) {
        findings.push(
          createAtsFinding({
            category: ATS_CATEGORIES.EXPERIENCE,
            severity: ATS_SEVERITIES.INFO,
            title: 'Opportunity for Measurable Outcome',
            message: 'Bullet describes an activity without measurable metrics or quantifiable results.',
            evidence: trimmed,
            section: 'experience',
            entityId: exp.id,
            bulletId,
            suggestion: 'If available, add concrete metrics (e.g. scale, percentage efficiency, dollar value, team size) to demonstrate impact.',
            ruleId: 'missing_measurable_outcome'
          })
        );
      }
    });
  });

  return findings;
}

/**
 * Validates education entries.
 * 
 * @param {Object} canonicalResume
 * @returns {Array<Object>} List of ATS findings
 */
export function checkEducationRules(canonicalResume) {
  const findings = [];
  const education = Array.isArray(canonicalResume?.education) ? canonicalResume.education : [];

  education.forEach((edu, idx) => {
    if (!edu || typeof edu !== 'object') return;
    const institution = edu.institution || '';
    const degree = edu.degree || '';

    if (!institution.trim()) {
      findings.push(
        createAtsFinding({
          category: ATS_CATEGORIES.STRUCTURE,
          severity: ATS_SEVERITIES.WARNING,
          title: 'Missing Institution Name',
          message: `Education entry #${idx + 1} is missing a university/college institution name.`,
          section: 'education',
          entityId: edu.id,
          suggestion: 'Provide the name of the granting institution.',
          ruleId: 'missing_institution'
        })
      );
    }

    if (!degree.trim()) {
      findings.push(
        createAtsFinding({
          category: ATS_CATEGORIES.STRUCTURE,
          severity: ATS_SEVERITIES.INFO,
          title: 'Degree Not Specified',
          message: `Education entry at "${institution || 'Institution'}" does not specify a degree level.`,
          section: 'education',
          entityId: edu.id,
          suggestion: 'Specify degree earned or in progress (e.g., B.S., M.S., High School Diploma).',
          ruleId: 'missing_degree'
        })
      );
    }
  });

  return findings;
}

function collectAllStrings(obj, result = []) {
  if (!obj) return result;
  if (typeof obj === 'string') {
    result.push(obj);
  } else if (Array.isArray(obj)) {
    obj.forEach((item) => collectAllStrings(item, result));
  } else if (typeof obj === 'object') {
    Object.values(obj).forEach((val) => collectAllStrings(val, result));
  }
  return result;
}

/**
 * Checks for formatting risks, control characters, and encoding glitches.
 * 
 * @param {Object} canonicalResume
 * @returns {Array<Object>} List of ATS findings
 */
export function checkFormattingRules(canonicalResume) {
  const findings = [];
  if (!canonicalResume) return findings;

  // Collect all textual content across the entire resume object
  const stringsToCheck = collectAllStrings(canonicalResume);

  let hasCorruptedChars = false;
  let hasControlChars = false;

  for (const str of stringsToCheck) {
    if (typeof str !== 'string') continue;

    // Check for Unicode replacement character \uFFFD (encoding glitch)
    if (/\uFFFD/.test(str)) {
      hasCorruptedChars = true;
    }

    // Check for non-printable control characters (excluding newline, carriage return, tab)
    // eslint-disable-next-line no-control-regex
    if (/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(str)) {
      hasControlChars = true;
    }

    if (hasCorruptedChars && hasControlChars) break;
  }

  if (hasCorruptedChars) {
    findings.push(
      createAtsFinding({
        category: ATS_CATEGORIES.FORMATTING,
        severity: ATS_SEVERITIES.ERROR,
        title: 'Corrupted Text Encoding Detected',
        message: 'Text contains corrupted characters (Unicode replacement character \uFFFD), indicating encoding loss.',
        suggestion: 'Re-enter or copy the affected text from a plain text source to ensure clean parsing.',
        ruleId: 'corrupted_encoding'
      })
    );
  }

  if (hasControlChars) {
    findings.push(
      createAtsFinding({
        category: ATS_CATEGORIES.FORMATTING,
        severity: ATS_SEVERITIES.WARNING,
        title: 'Unusual Control Characters Detected',
        message: 'Resume contains hidden non-printable control characters that may confuse ATS parsers.',
        suggestion: 'Clean the text using standard keyboard characters.',
        ruleId: 'control_characters'
      })
    );
  }

  return findings;
}
