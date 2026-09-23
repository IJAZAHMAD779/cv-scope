/**
 * AI Suggestion Application Layer
 * 
 * Applies validated AI suggestions to a canonical resume using the
 * authoritative canonicalResumeEditor mutation layer.
 * 
 * Guarantees:
 * - Untrusted suggestions are pre-validated before application.
 * - Stale suggestions (where user manually edited target text) are rejected.
 * - Entity and bullet IDs remain stable throughout the mutation.
 * - The original canonical resume object is never mutated.
 * - Arbitrary property mutations are strictly blocked.
 */

import { validateAISuggestion, checkSuggestionStaleness } from './aiSuggestionValidation.js';
import { SUGGESTION_STATUS } from './aiSuggestion.js';
import {
  updateExperienceBullet,
  updateProjectBullet,
  updateSummary
} from './canonicalResumeEditor.js';

/**
 * Applies an AI suggestion to the canonical resume.
 * 
 * @param {Object} canonicalResume - The current canonical resume
 * @param {Object} suggestion - The suggestion to apply
 * @returns {{
 *   applied: boolean,
 *   reason?: string,
 *   errors?: string[],
 *   currentText?: string|null,
 *   updatedResume: Object,
 *   suggestion: Object
 * }}
 */
export function applyAISuggestion(canonicalResume, suggestion) {
  if (!canonicalResume || typeof canonicalResume !== 'object') {
    return {
      applied: false,
      reason: 'missing_canonical_resume',
      errors: ['A valid canonical resume object is required.'],
      updatedResume: canonicalResume,
      suggestion: suggestion ? { ...suggestion, status: SUGGESTION_STATUS.INVALID } : null
    };
  }

  // 1. Validation check
  const validation = validateAISuggestion(suggestion, canonicalResume);
  if (!validation.valid) {
    return {
      applied: false,
      reason: 'invalid_suggestion',
      errors: validation.errors,
      updatedResume: canonicalResume,
      suggestion: {
        ...suggestion,
        status: SUGGESTION_STATUS.INVALID
      }
    };
  }

  // 2. Stale target check
  const staleness = checkSuggestionStaleness(suggestion, canonicalResume);
  if (staleness.isStale) {
    return {
      applied: false,
      reason: staleness.reason || 'stale_target',
      currentText: staleness.currentText,
      errors: [`Target text has changed since this suggestion was created. Current text: "${staleness.currentText ?? ''}"`],
      updatedResume: canonicalResume,
      suggestion: {
        ...suggestion,
        status: SUGGESTION_STATUS.STALE
      }
    };
  }

  const { target, suggestedText } = suggestion;

  // 3. Delegate mutation to canonicalResumeEditor
  let updatedResume;

  if (target.section === 'experience' && target.field === 'bullet') {
    updatedResume = updateExperienceBullet(
      canonicalResume,
      target.entityId,
      target.bulletId,
      suggestedText
    );
  } else if (target.section === 'projects' && target.field === 'bullet') {
    updatedResume = updateProjectBullet(
      canonicalResume,
      target.entityId,
      target.bulletId,
      suggestedText
    );
  } else if (target.section === 'summary') {
    updatedResume = updateSummary(
      canonicalResume,
      suggestedText
    );
  } else {
    // Unsupported target field combination for this batch
    return {
      applied: false,
      reason: 'unsupported_target_mutation',
      errors: [`Mutation for target section "${target.section}" and field "${target.field}" is not supported.`],
      updatedResume: canonicalResume,
      suggestion: {
        ...suggestion,
        status: SUGGESTION_STATUS.INVALID
      }
    };
  }

  return {
    applied: true,
    updatedResume,
    suggestion: {
      ...suggestion,
      status: SUGGESTION_STATUS.ACCEPTED
    }
  };
}
