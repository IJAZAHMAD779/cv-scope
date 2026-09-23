/**
 * ATS Analysis Data Model (Batch 9)
 * 
 * Standardized data models for deterministic ATS analysis results, category breakdowns,
 * and structured explainable findings.
 */

export const ATS_CATEGORIES = Object.freeze({
  PARSING: 'parsing',
  STRUCTURE: 'structure',
  CONTACT: 'contact',
  CONTENT: 'content',
  KEYWORDS: 'keywords',
  EXPERIENCE: 'experience',
  FORMATTING: 'formatting'
});

export const ATS_SEVERITIES = Object.freeze({
  ERROR: 'error',
  WARNING: 'warning',
  INFO: 'info',
  SUCCESS: 'success'
});

/**
 * Creates a standardized, explainable ATS finding.
 * 
 * @param {Object} params
 * @param {string} [params.id] - Stable finding identifier
 * @param {string} params.category - One of ATS_CATEGORIES
 * @param {string} params.severity - One of ATS_SEVERITIES
 * @param {string} params.title - Concise finding title
 * @param {string} params.message - Explainable description of the risk or strength
 * @param {string} [params.evidence=''] - Concrete snippet or value from resume/pdf
 * @param {string} [params.section=''] - Resume section where finding originated
 * @param {string} [params.entityId=''] - Stable entity ID (experience, project, education)
 * @param {string} [params.bulletId=''] - Stable bullet ID if specific to a bullet
 * @param {string} [params.suggestion=''] - Constructive action candidate can take
 * @param {string} [params.ruleId=''] - Identifier of the deterministic rule
 * @returns {Object} Structured finding
 */
export function createAtsFinding({
  id = '',
  category = ATS_CATEGORIES.STRUCTURE,
  severity = ATS_SEVERITIES.INFO,
  title = '',
  message = '',
  evidence = '',
  section = '',
  entityId = '',
  bulletId = '',
  suggestion = '',
  ruleId = ''
} = {}) {
  const findingId = id || `ats-${category}-${ruleId || 'rule'}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    id: findingId,
    category,
    severity,
    title,
    message,
    evidence,
    section,
    entityId,
    bulletId,
    suggestion,
    ruleId
  };
}

/**
 * Creates a standardized ATS Analysis result.
 * 
 * @param {Object} params
 * @param {number} [params.overallScore=0] - 0-100 overall ATS readiness score
 * @param {Object} [params.categories={}] - Category breakdown scores and findings
 * @param {Array<Object>} [params.findings=[]] - Flattened list of all findings
 * @param {Array<string>} [params.summary=[]] - High-level summary statements
 * @param {Object} [params.metadata={}] - Run metadata
 * @returns {Object} Structured AtsAnalysis object
 */
export function createAtsAnalysis({
  overallScore = 0,
  categories = {},
  findings = [],
  summary = [],
  metadata = {}
} = {}) {
  const defaultCategory = (name) => ({
    name,
    score: 100,
    findings: []
  });

  return {
    overallScore: Math.max(0, Math.min(100, Math.round(overallScore))),
    categories: {
      parsing: categories.parsing || defaultCategory('Parsing & Extractability'),
      structure: categories.structure || defaultCategory('Section Structure'),
      contact: categories.contact || defaultCategory('Contact Information'),
      content: categories.content || defaultCategory('Skills & Content'),
      keywords: categories.keywords || defaultCategory('Job Description Keywords'),
      experience: categories.experience || defaultCategory('Experience & Bullets'),
      formatting: categories.formatting || defaultCategory('Formatting & Integrity')
    },
    findings: Array.isArray(findings) ? findings : [],
    summary: Array.isArray(summary) ? summary : [],
    metadata: {
      hasJobDescription: Boolean(metadata.hasJobDescription),
      hasPdfVerification: Boolean(metadata.hasPdfVerification),
      analyzedAt: metadata.analyzedAt || new Date().toISOString(),
      ...metadata
    }
  };
}
