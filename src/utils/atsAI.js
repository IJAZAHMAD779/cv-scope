/**
 * AI Interpretation & Precision Targeting Layer for ATS Analysis (Batch 9)
 * 
 * Rules:
 * - Deterministic facts (scores, rule violations, missing fields, PDF extraction status)
 *   are owned by the deterministic ATS engine and CANNOT be overridden by AI.
 * - AI interprets those facts to generate qualitative coaching recommendations and targeted
 *   bullet rewrite suggestions using the Batch 7 AISuggestion architecture.
 * - AI NEVER invents metrics, percentages, dollar values, or fake achievements.
 */

import { createAISuggestion, SUGGESTION_STATUS } from '../models/aiSuggestion.js';
import { ATS_SEVERITIES } from '../models/atsAnalysis.js';

/**
 * Maps passive verbs to strong action verb alternatives.
 */
const VERB_REPLACEMENTS = {
  'worked on': 'Engineered',
  'helped with': 'Assisted in designing',
  'assisted with': 'Collaborated on',
  'assisted in': 'Collaborated on',
  'responsible for': 'Spearheaded',
  'in charge of': 'Directed',
  'duties included': 'Executed',
  'participated in': 'Contributed to',
  'tasked with': 'Led the development of',
  'handled': 'Managed',
  'involved in': 'Co-engineered',
  'attempted to': 'Initiated',
  'served as': 'Operated as'
};

/**
 * Generates targeted AI suggestions and human-friendly coaching recommendations
 * based strictly on deterministic ATS analysis findings.
 * 
 * @param {Object} atsAnalysis - Deterministic AtsAnalysis model
 * @param {Object} canonicalResume - The CanonicalResume
 * @returns {{
 *   recommendations: Array<string>,
 *   aiSuggestions: Array<Object>
 * }}
 */
export function interpretAtsFindings(atsAnalysis, canonicalResume) {
  if (!atsAnalysis || !canonicalResume) {
    return { recommendations: [], aiSuggestions: [] };
  }

  const recommendations = [];
  const aiSuggestions = [];

  const findings = atsAnalysis.findings || [];

  // 1. High-Priority Errors & Warnings Recommendations
  const errors = findings.filter((f) => f.severity === ATS_SEVERITIES.ERROR);
  const warnings = findings.filter((f) => f.severity === ATS_SEVERITIES.WARNING);

  if (errors.length > 0) {
    recommendations.push(
      `Critical Structural Fixes: Resolve ${errors.length} item(s) (e.g. ${errors[0].title}) to ensure automated parsers can process your resume.`
    );
  }

  if (warnings.length > 0) {
    const topWarning = warnings[0];
    recommendations.push(
      `Contact & Experience Cleanliness: ${topWarning.message} ${topWarning.suggestion || ''}`
    );
  }

  // 2. Generate Targeted Suggestions for Weak Verbs
  const weakVerbFindings = findings.filter((f) => f.ruleId === 'weak_action_verb');
  weakVerbFindings.forEach((wv) => {
    if (!wv.entityId || !wv.bulletId || !wv.evidence) return;

    // Locate the bullet in canonicalResume
    for (const exp of canonicalResume.experience || []) {
      if (exp.id === wv.entityId) {
        for (const bullet of exp.bullets || []) {
          if (bullet.id === wv.bulletId) {
            let suggested = bullet.text;
            for (const [weak, strong] of Object.entries(VERB_REPLACEMENTS)) {
              const regex = new RegExp(`^${weak}\\b`, 'i');
              if (regex.test(suggested)) {
                suggested = suggested.replace(regex, strong);
                break;
              }
            }

            if (suggested !== bullet.text) {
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
                  reason: `Strengthens opening verb from passive phrasing to strong action verb for ATS readability.`,
                  category: 'action_verb',
                  status: SUGGESTION_STATUS.PENDING,
                  context: `Experience → ${exp.position || 'Role'}`
                })
              );
            }
          }
        }
      }
    }
  });

  // 3. Recommendation for Measurable Outcomes (Prompts user to add their own numbers, never inventing)
  const metricFindings = findings.filter((f) => f.ruleId === 'missing_measurable_outcome');
  if (metricFindings.length > 0) {
    recommendations.push(
      `Quantify Impact: ${metricFindings.length} bullet point(s) describe activities without measurable outcomes. If you have metrics (e.g. % performance increase, team size, scale), add them to demonstrate concrete impact.`
    );
  }

  // 4. Job Description Keyword Recommendation (if JD was evaluated)
  const jdMissing = findings.filter((f) => f.ruleId === 'jd_missing_skill');
  if (jdMissing.length > 0) {
    const missingSample = jdMissing.slice(0, 3).map((f) => f.evidence).join(', ');
    recommendations.push(
      `Target Job Alignment: Consider adding demonstrated experience with ${missingSample} if you have used them in past roles.`
    );
  }

  return {
    recommendations,
    aiSuggestions
  };
}
