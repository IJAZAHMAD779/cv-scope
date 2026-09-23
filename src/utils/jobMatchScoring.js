/**
 * Job Match Scoring Engine
 * 
 * Computes deterministic, transparent match scores from objective coverage metrics.
 * 
 * Weights:
 * - Skills Match: 40%
 * - Experience Duration: 25%
 * - Qualifications / Requirements: 20%
 * - Keywords & Domain Terminology: 15%
 * 
 * If a particular requirement is not specified in the JD (e.g. 0 required years),
 * weights are dynamically rebalanced across active dimensions.
 */

export const DEFAULT_WEIGHTS = {
  skills: 0.40,
  experience: 0.25,
  qualifications: 0.20,
  keywords: 0.15
};

/**
 * Calculates deterministic match scores from raw metrics.
 * 
 * @param {Object} params
 * @param {number} params.matchedSkillsCount
 * @param {number} params.totalSkillsCount
 * @param {number} params.partialSkillsCount
 * @param {number} params.candidateYears
 * @param {number} params.requiredYears
 * @param {number} params.matchedQualificationsCount
 * @param {number} params.totalQualificationsCount
 * @param {number} params.matchedKeywordsCount
 * @param {number} params.totalKeywordsCount
 * @returns {{
 *   overallScore: number,
 *   coverage: { skills: number, experience: number, qualifications: number, keywords: number },
 *   breakdown: Object
 * }}
 */
export function calculateJobMatchScore({
  matchedSkillsCount = 0,
  totalSkillsCount = 0,
  partialSkillsCount = 0,
  candidateYears = 0,
  requiredYears = 0,
  matchedQualificationsCount = 0,
  totalQualificationsCount = 0,
  matchedKeywordsCount = 0,
  totalKeywordsCount = 0
} = {}) {
  // 1. Skills Coverage (full match = 1.0, partial match = 0.5)
  let skillsScore = 100;
  if (totalSkillsCount > 0) {
    const effectiveMatches = matchedSkillsCount + (partialSkillsCount * 0.5);
    skillsScore = Math.min(100, Math.round((effectiveMatches / totalSkillsCount) * 100));
  }

  // 2. Experience Duration Coverage
  let experienceScore = 100;
  if (requiredYears > 0) {
    if (candidateYears >= requiredYears) {
      experienceScore = 100;
    } else {
      // Partial credit for candidate having some experience
      experienceScore = Math.max(0, Math.min(100, Math.round((candidateYears / requiredYears) * 100)));
    }
  }

  // 3. Qualifications Coverage
  let qualificationsScore = 100;
  if (totalQualificationsCount > 0) {
    qualificationsScore = Math.min(100, Math.round((matchedQualificationsCount / totalQualificationsCount) * 100));
  }

  // 4. Keywords Coverage
  let keywordsScore = 100;
  if (totalKeywordsCount > 0) {
    keywordsScore = Math.min(100, Math.round((matchedKeywordsCount / totalKeywordsCount) * 100));
  }

  // 5. Weight Normalization (rebalance if certain JD dimensions are absent)
  let totalActiveWeight = 0;
  const activeWeights = {
    skills: totalSkillsCount > 0 ? DEFAULT_WEIGHTS.skills : 0,
    experience: requiredYears > 0 ? DEFAULT_WEIGHTS.experience : 0,
    qualifications: totalQualificationsCount > 0 ? DEFAULT_WEIGHTS.qualifications : 0,
    keywords: totalKeywordsCount > 0 ? DEFAULT_WEIGHTS.keywords : 0
  };

  Object.values(activeWeights).forEach((w) => { totalActiveWeight += w; });

  // If no specific criteria could be extracted from the JD, return safe default
  if (totalActiveWeight === 0) {
    return {
      overallScore: 0,
      coverage: { skills: 0, experience: 0, qualifications: 0, keywords: 0 },
      breakdown: { activeWeights, normalizedWeights: activeWeights }
    };
  }

  const normalizedWeights = {
    skills: activeWeights.skills / totalActiveWeight,
    experience: activeWeights.experience / totalActiveWeight,
    qualifications: activeWeights.qualifications / totalActiveWeight,
    keywords: activeWeights.keywords / totalActiveWeight
  };

  const rawOverall = (
    skillsScore * normalizedWeights.skills +
    experienceScore * normalizedWeights.experience +
    qualificationsScore * normalizedWeights.qualifications +
    keywordsScore * normalizedWeights.keywords
  );

  const overallScore = Math.max(0, Math.min(100, Math.round(rawOverall)));

  return {
    overallScore,
    coverage: {
      skills: skillsScore,
      experience: experienceScore,
      qualifications: qualificationsScore,
      keywords: keywordsScore
    },
    breakdown: {
      weights: normalizedWeights,
      skillsScore,
      experienceScore,
      qualificationsScore,
      keywordsScore
    }
  };
}
