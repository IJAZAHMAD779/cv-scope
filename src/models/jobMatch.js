/**
 * Structured Job Match Model & Schema Definition
 * 
 * Defines the deterministic matching results between a CanonicalResume
 * and a structured JobDescription.
 */

export const JOB_MATCH_SCHEMA_VERSION = '1.0.0';

/**
 * Creates a structured JobMatchResult object with standardized defaults.
 * 
 * @param {Object} [overrides={}]
 * @returns {Object} JobMatchResult
 */
export function createJobMatchResult(overrides = {}) {
  const coverage = overrides.coverage || {};

  return {
    version: JOB_MATCH_SCHEMA_VERSION,
    overallScore: typeof overrides.overallScore === 'number' ? Math.round(overrides.overallScore) : 0,
    coverage: {
      skills: typeof coverage.skills === 'number' ? Math.round(coverage.skills) : 0,
      experience: typeof coverage.experience === 'number' ? Math.round(coverage.experience) : 0,
      qualifications: typeof coverage.qualifications === 'number' ? Math.round(coverage.qualifications) : 0,
      keywords: typeof coverage.keywords === 'number' ? Math.round(coverage.keywords) : 0
    },
    matchedSkills: Array.isArray(overrides.matchedSkills) ? [...overrides.matchedSkills] : [],
    missingSkills: Array.isArray(overrides.missingSkills) ? [...overrides.missingSkills] : [],
    partialMatches: Array.isArray(overrides.partialMatches) ? [...overrides.partialMatches] : [],
    matchedKeywords: Array.isArray(overrides.matchedKeywords) ? [...overrides.matchedKeywords] : [],
    missingKeywords: Array.isArray(overrides.missingKeywords) ? [...overrides.missingKeywords] : [],
    experienceAnalysis: {
      requiredYears: overrides.experienceAnalysis?.requiredYears ?? 0,
      actualYears: overrides.experienceAnalysis?.actualYears ?? 0,
      met: Boolean(overrides.experienceAnalysis?.met),
      gapYears: overrides.experienceAnalysis?.gapYears ?? 0,
      details: overrides.experienceAnalysis?.details || ''
    },
    educationAnalysis: {
      requiredDegree: overrides.educationAnalysis?.requiredDegree || '',
      candidateDegrees: Array.isArray(overrides.educationAnalysis?.candidateDegrees)
        ? [...overrides.educationAnalysis.candidateDegrees]
        : [],
      met: Boolean(overrides.educationAnalysis?.met)
    },
    warnings: Array.isArray(overrides.warnings) ? [...overrides.warnings] : [],
    metadata: {
      calculatedAt: new Date().toISOString(),
      ...(overrides.metadata || {})
    }
  };
}
