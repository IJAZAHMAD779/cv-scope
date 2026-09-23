/**
 * ATS Analysis Engine & Scoring Orchestrator (Batch 9)
 * 
 * Deterministically orchestrates rules, category scoring, Batch 8 JD match integration,
 * PDF extraction validation, and overall ATS readiness calculation.
 */

import {
  createAtsAnalysis,
  createAtsFinding,
  ATS_CATEGORIES,
  ATS_SEVERITIES
} from '../models/atsAnalysis.js';
import {
  checkStructureRules,
  checkContactRules,
  checkSkillsRules,
  checkExperienceRules,
  checkEducationRules,
  checkFormattingRules
} from './atsRules.js';
import { matchJobDescription } from './jobDescriptionMatcher.js';
import { validatePdfExtractability } from './atsPdfValidator.js';

/**
 * Calculates a category score (0-100) based on severity deductions.
 * 
 * @param {Array<Object>} findings - Category-specific findings
 * @returns {number} Score from 0 to 100
 */
export function calculateCategoryScore(findings = []) {
  let score = 100;

  for (const f of findings) {
    if (f.severity === ATS_SEVERITIES.ERROR) {
      score -= 25;
    } else if (f.severity === ATS_SEVERITIES.WARNING) {
      score -= 10;
    } else if (f.severity === ATS_SEVERITIES.INFO) {
      // Info findings are light suggestions or opportunities
      score -= 2;
    }
  }

  return Math.max(0, Math.min(100, Math.round(score)));
}

/**
 * Runs a deterministic ATS analysis against a CanonicalResume.
 * 
 * @param {Object} canonicalResume - The source-of-truth canonical resume
 * @param {Object} [options={}]
 * @param {string|Object} [options.jobDescription] - Optional raw JD text or JobDescription model
 * @param {Object} [options.jobMatchResult] - Optional pre-computed Batch 8 JobMatchResult
 * @param {Uint8Array|string} [options.pdfBytesOrText] - Optional generated PDF bytes or extracted text
 * @returns {Promise<Object>} AtsAnalysis model
 */
export async function runAtsAnalysis(canonicalResume, options = {}) {
  const {
    jobDescription,
    jobMatchResult,
    pdfBytesOrText
  } = options;

  const allFindings = [];

  // 1. Structure Rules
  const structureFindings = [
    ...checkStructureRules(canonicalResume),
    ...checkEducationRules(canonicalResume)
  ];
  allFindings.push(...structureFindings);

  // 2. Contact Rules
  const contactFindings = checkContactRules(canonicalResume);
  allFindings.push(...contactFindings);

  // 3. Skills Presentation Rules
  const skillsFindings = checkSkillsRules(canonicalResume);
  allFindings.push(...skillsFindings);

  // 4. Experience & Bullet Quality Rules
  const experienceFindings = checkExperienceRules(canonicalResume);
  allFindings.push(...experienceFindings);

  // 5. Formatting & Integrity Rules
  const formattingFindings = checkFormattingRules(canonicalResume);
  allFindings.push(...formattingFindings);

  // 6. PDF Text Extractability Validation (Optional if PDF provided)
  const parsingFindings = [];
  let pdfVerified = false;

  if (pdfBytesOrText) {
    const pdfRes = await validatePdfExtractability(canonicalResume, pdfBytesOrText);
    parsingFindings.push(...pdfRes.findings);
    pdfVerified = pdfRes.verified;
    allFindings.push(...parsingFindings);
  }

  // 7. JD Keywords & Alignment Integration (Reusing Batch 8)
  const keywordFindings = [];
  let matchResult = jobMatchResult || null;

  if (!matchResult && jobDescription) {
    matchResult = matchJobDescription(canonicalResume, jobDescription);
  }

  const hasJobDescription = Boolean(matchResult);

  if (matchResult) {
    // Missing required skills
    (matchResult.missingSkills || []).forEach((missing) => {
      keywordFindings.push(
        createAtsFinding({
          category: ATS_CATEGORIES.KEYWORDS,
          severity: missing.required ? ATS_SEVERITIES.WARNING : ATS_SEVERITIES.INFO,
          title: `Target JD Skill Absent: "${missing.name}"`,
          message: `The target job description specifies "${missing.name}", which was not identified anywhere on your resume.`,
          evidence: missing.name,
          suggestion: `Add demonstrated experience with "${missing.name}" if you have utilized it in past roles or projects.`,
          ruleId: 'jd_missing_skill'
        })
      );
    });

    // Partial semantic matches
    (matchResult.partialMatches || []).forEach((partial) => {
      keywordFindings.push(
        createAtsFinding({
          category: ATS_CATEGORIES.KEYWORDS,
          severity: ATS_SEVERITIES.INFO,
          title: `Partial Terminology Match: "${partial.jdRequirement}"`,
          message: partial.reason || `Resume mentions related terminology without exact keyword "${partial.jdRequirement}".`,
          evidence: partial.resumeEvidence,
          suggestion: `Consider explicitly adopting the job posting's exact phrasing "${partial.jdRequirement}".`,
          ruleId: 'jd_partial_skill_match'
        })
      );
    });

    // Experience duration gap
    if (matchResult.experienceAnalysis && !matchResult.experienceAnalysis.met && matchResult.experienceAnalysis.requiredYears > 0) {
      experienceFindings.push(
        createAtsFinding({
          category: ATS_CATEGORIES.EXPERIENCE,
          severity: ATS_SEVERITIES.WARNING,
          title: `Job Experience Gap: ${matchResult.experienceAnalysis.gapYears} Year(s) Shortfall`,
          message: matchResult.experienceAnalysis.details || 'Candidate experience duration is less than the JD requirement.',
          suggestion: 'Emphasize high-ownership, senior deliverables to bridge duration expectations.',
          ruleId: 'jd_experience_gap'
        })
      );
    }

    allFindings.push(...keywordFindings);
  }

  // Calculate Category Scores
  const structureScore = calculateCategoryScore(structureFindings);
  const contactScore = calculateCategoryScore(contactFindings);
  const contentScore = calculateCategoryScore(skillsFindings);
  const experienceScore = calculateCategoryScore(experienceFindings);
  const formattingScore = calculateCategoryScore(formattingFindings);
  const parsingScore = pdfBytesOrText ? calculateCategoryScore(parsingFindings) : 100;
  const keywordsScore = hasJobDescription ? calculateCategoryScore(keywordFindings) : 100;

  // Calculate Overall Weighted Score
  let overallScore;

  if (hasJobDescription) {
    // With JD
    overallScore =
      experienceScore * 0.25 +
      structureScore * 0.15 +
      contactScore * 0.15 +
      contentScore * 0.15 +
      formattingScore * 0.15 +
      keywordsScore * 0.15;
  } else {
    // Without JD: Rebalance weights dynamically without penalizing for absent JD
    overallScore =
      experienceScore * 0.30 +
      structureScore * 0.20 +
      contactScore * 0.20 +
      contentScore * 0.15 +
      formattingScore * 0.15;
  }

  // Construct High-Level Summary Statements
  const summary = [];
  const errorCount = allFindings.filter((f) => f.severity === ATS_SEVERITIES.ERROR).length;
  const warningCount = allFindings.filter((f) => f.severity === ATS_SEVERITIES.WARNING).length;
  const oppCount = allFindings.filter((f) => f.severity === ATS_SEVERITIES.INFO).length;

  if (errorCount === 0 && warningCount === 0) {
    summary.push('Excellent ATS readiness: No critical parsing or structural issues detected.');
  } else {
    if (errorCount > 0) summary.push(`${errorCount} critical item(s) require attention for clean ATS parsing.`);
    if (warningCount > 0) summary.push(`${warningCount} potential formatting or content warning(s) detected.`);
  }

  if (oppCount > 0) {
    summary.push(`${oppCount} bullet impact and measurable outcome opportunities identified.`);
  }

  if (hasJobDescription) {
    summary.push(`Evaluated against target role with ${matchResult.matchedSkills?.length || 0} matched skill(s).`);
  }

  if (pdfVerified) {
    summary.push('Vector PDF text extraction verified successfully.');
  }

  return createAtsAnalysis({
    overallScore,
    categories: {
      structure: { name: 'Section Structure', score: structureScore, findings: structureFindings },
      contact: { name: 'Contact Information', score: contactScore, findings: contactFindings },
      content: { name: 'Skills Presentation', score: contentScore, findings: skillsFindings },
      experience: { name: 'Experience & Bullets', score: experienceScore, findings: experienceFindings },
      formatting: { name: 'Formatting & Integrity', score: formattingScore, findings: formattingFindings },
      parsing: { name: 'Parsing & Extractability', score: parsingScore, findings: parsingFindings },
      keywords: { name: 'JD Keyword Alignment', score: keywordsScore, findings: keywordFindings }
    },
    findings: allFindings,
    summary,
    metadata: {
      hasJobDescription,
      hasPdfVerification: Boolean(pdfBytesOrText),
      analyzedAt: new Date().toISOString()
    }
  });
}
