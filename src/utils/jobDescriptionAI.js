/**
 * AI Interpretation Layer for Job Description Matching
 * 
 * Rules:
 * - Deterministic facts (overallScore, matchedSkills, missingSkills, experienceAnalysis)
 *   are owned by the deterministic matcher and CANNOT be overridden by AI.
 * - AI interprets those facts to generate qualitative tailoring tips and targeted
 *   bullet rewrite suggestions using the Batch 7 AISuggestion architecture.
 */

import { createAISuggestion, SUGGESTION_STATUS } from '../models/aiSuggestion.js';

/**
 * Generates rule-based or AI-assisted suggestions and qualitative insights
 * based strictly on deterministic match facts.
 * 
 * @param {Object} matchResult - Deterministic JobMatchResult
 * @param {Object} canonicalResume - The CanonicalResume
 * @param {Array<Object>} [aiRecommendations=[]] - Optional AI recommendations
 * @returns {{
 *   tailoringTips: string[],
 *   aiSuggestions: Array<Object>
 * }}
 */
export function interpretJobMatchFacts(matchResult, canonicalResume, aiRecommendations = []) {
  if (!matchResult || !canonicalResume) {
    return { tailoringTips: [], aiSuggestions: [] };
  }

  const tailoringTips = [];
  const aiSuggestions = [];

  // 1. Tip for Experience Gap
  if (matchResult.experienceAnalysis && !matchResult.experienceAnalysis.met && matchResult.experienceAnalysis.requiredYears > 0) {
    tailoringTips.push(
      `Experience Gap: The position specifies ${matchResult.experienceAnalysis.requiredYears}+ years, while your resume shows approximately ${matchResult.experienceAnalysis.actualYears} years. Emphasize senior-level scope and high-impact deliverables to offset duration.`
    );
  }

  // 2. Tips for Partial Matches
  (matchResult.partialMatches || []).forEach((partial) => {
    const displayTerm = partial.jdRequirement === 'rest_api' ? 'REST APIs' : partial.jdRequirement;
    tailoringTips.push(
      `Bridge Terminology: ${partial.reason} Consider explicitly phrasing this using the job description's term "${displayTerm}" (${partial.jdRequirement}).`
    );
  });

  // 3. Tips for Missing Skills
  if (matchResult.missingSkills && matchResult.missingSkills.length > 0) {
    const topMissing = matchResult.missingSkills.slice(0, 4).map((s) => s.name).join(', ');
    tailoringTips.push(
      `Missing Key Qualifications: Consider adding demonstrated experience with ${topMissing} if you have used them in academic, side, or open-source projects.`
    );
  }

  // 4. Generate targeted suggestions for partial matches
  // If resume has a bullet related to a partial match, produce an AISuggestion targeting that bullet!
  (matchResult.partialMatches || []).forEach((partial) => {
    // Find the bullet in canonicalResume.experience
    for (const exp of canonicalResume.experience || []) {
      for (const bullet of exp.bullets || []) {
        if (bullet.text === partial.resumeEvidence) {
          // Construct targeted suggestion
          const suggested = `${bullet.text.replace(/\.$/, '')}, utilizing ${partial.jdRequirement} standards.`;
          aiSuggestions.push(
            createAISuggestion({
              target: {
                section: 'experience',
                entityId: exp.id,
                field: 'bullet',
                bulletId: bullet.id
              },
              originalText: bullet.text,
              suggestedText: suggested,
              reason: `Aligns existing experience directly with the target job requirement for "${partial.jdRequirement}".`,
              category: 'job_match',
              status: SUGGESTION_STATUS.PENDING,
              context: `Experience → ${exp.position || exp.role || 'Position'}${exp.company ? ` at ${exp.company}` : ''}`
            })
          );
          break;
        }
      }
    }
  });

  // 5. Incorporate any external AI recommendations if provided
  if (Array.isArray(aiRecommendations)) {
    aiRecommendations.forEach((rec) => {
      if (typeof rec === 'string' && rec.trim()) {
        tailoringTips.push(rec.trim());
      }
    });
  }

  return {
    tailoringTips,
    aiSuggestions
  };
}
