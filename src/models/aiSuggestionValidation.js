/**
 * AI Suggestion Validation and Staleness Detection Engine
 * 
 * Treats AI suggestions as untrusted input. Performs defensive validation
 * against the canonical resume model without throwing runtime errors.
 */

import { SUGGESTION_STATUS } from './aiSuggestion';

export const SUPPORTED_TARGET_SECTIONS = [
  'experience',
  'summary',
  'projects',
  'education',
  'skills',
  'certifications',
  'achievements',
  'basics'
];

/**
 * Validates an AI suggestion against structural invariants and canonical targets.
 * 
 * @param {Object} suggestion - Untrusted suggestion object
 * @param {Object} canonicalResume - The current canonical resume
 * @returns {{ valid: boolean, errors: string[], warnings: string[] }}
 */
export function validateAISuggestion(suggestion, canonicalResume) {
  const errors = [];
  const warnings = [];

  if (!suggestion || typeof suggestion !== 'object') {
    return {
      valid: false,
      errors: ['Suggestion must be a non-null object.'],
      warnings: []
    };
  }

  // 1. Basic properties
  if (!suggestion.id || typeof suggestion.id !== 'string') {
    errors.push('Suggestion is missing a valid string id.');
  }

  const validStatuses = Object.values(SUGGESTION_STATUS);
  if (!suggestion.status || !validStatuses.includes(suggestion.status)) {
    errors.push(`Invalid suggestion status: "${suggestion.status}". Expected one of: ${validStatuses.join(', ')}.`);
  }

  if (typeof suggestion.suggestedText !== 'string' || !suggestion.suggestedText.trim()) {
    errors.push('Suggestion must provide non-empty suggestedText.');
  }

  // 2. Target validation
  const target = suggestion.target;
  if (!target || typeof target !== 'object') {
    errors.push('Suggestion is missing a valid target object.');
    return { valid: false, errors, warnings };
  }

  if (!target.section || !SUPPORTED_TARGET_SECTIONS.includes(target.section)) {
    errors.push(`Target section "${target.section}" is unsupported. Supported: ${SUPPORTED_TARGET_SECTIONS.join(', ')}.`);
    return { valid: false, errors, warnings };
  }

  if (!canonicalResume || typeof canonicalResume !== 'object') {
    warnings.push('No canonical resume provided for deep entity resolution.');
    return { valid: errors.length === 0, errors, warnings };
  }

  // 3. Deep target resolution within canonicalResume
  if (target.section === 'experience') {
    if (!target.entityId) {
      errors.push('Experience target requires an entityId.');
    } else {
      const exp = (canonicalResume.experience || []).find((e) => e.id === target.entityId);
      if (!exp) {
        errors.push(`Target experience entry with id "${target.entityId}" does not exist in resume.`);
      } else if (target.field === 'bullet') {
        if (!target.bulletId) {
          errors.push('Experience bullet target requires a bulletId.');
        } else {
          const bullet = (exp.bullets || []).find((b) => b.id === target.bulletId);
          if (!bullet) {
            errors.push(`Target bullet with id "${target.bulletId}" does not exist in experience entry "${target.entityId}".`);
          }
        }
      }
    }
  } else if (target.section === 'projects') {
    if (!target.entityId) {
      errors.push('Project target requires an entityId.');
    } else {
      const proj = (canonicalResume.projects || []).find((p) => p.id === target.entityId);
      if (!proj) {
        errors.push(`Target project with id "${target.entityId}" does not exist in resume.`);
      } else if (target.field === 'bullet') {
        if (!target.bulletId) {
          errors.push('Project bullet target requires a bulletId.');
        } else {
          const bullet = (proj.bullets || []).find((b) => b.id === target.bulletId);
          if (!bullet) {
            errors.push(`Target bullet with id "${target.bulletId}" does not exist in project "${target.entityId}".`);
          }
        }
      }
    }
  } else if (target.section === 'summary') {
    if (target.field && target.field !== 'summary') {
      warnings.push(`Unrecognized field "${target.field}" for summary section.`);
    }
  }

  // 4. Sanity warnings on originalText
  if (typeof suggestion.originalText !== 'string' || !suggestion.originalText.trim()) {
    warnings.push('Suggestion is missing originalText; staleness detection will be limited.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Resolves the current target text from canonicalResume.
 * 
 * @param {Object} target - { section, entityId, field, bulletId }
 * @param {Object} canonicalResume - The canonical resume
 * @returns {string|null} Current text or null if target not found
 */
export function resolveTargetText(target, canonicalResume) {
  if (!target || !canonicalResume) return null;

  if (target.section === 'experience') {
    const exp = (canonicalResume.experience || []).find((e) => e.id === target.entityId);
    if (!exp) return null;
    if (target.field === 'bullet') {
      const bullet = (exp.bullets || []).find((b) => b.id === target.bulletId);
      return bullet ? bullet.text : null;
    }
    return exp[target.field] ?? null;
  }

  if (target.section === 'projects') {
    const proj = (canonicalResume.projects || []).find((p) => p.id === target.entityId);
    if (!proj) return null;
    if (target.field === 'bullet') {
      const bullet = (proj.bullets || []).find((b) => b.id === target.bulletId);
      return bullet ? bullet.text : null;
    }
    return proj[target.field] ?? null;
  }

  if (target.section === 'summary') {
    return typeof canonicalResume.summary === 'string'
      ? canonicalResume.summary
      : (canonicalResume.summary?.text ?? '');
  }

  return null;
}

/**
 * Checks whether an AI suggestion has become stale because the user
 * manually modified or removed the target text in the canonical resume.
 * 
 * @param {Object} suggestion - The suggestion to check
 * @param {Object} canonicalResume - The current canonical resume
 * @returns {{ isStale: boolean, currentText: string|null, reason?: string }}
 */
export function checkSuggestionStaleness(suggestion, canonicalResume) {
  if (!suggestion?.target || !canonicalResume) {
    return { isStale: true, currentText: null, reason: 'missing_target_or_resume' };
  }

  const currentText = resolveTargetText(suggestion.target, canonicalResume);

  if (currentText === null) {
    return { isStale: true, currentText: null, reason: 'target_not_found' };
  }

  // Exact comparison after trimming whitespace
  const normCurrent = currentText.trim();
  const normOriginal = (suggestion.originalText || '').trim();

  if (normCurrent !== normOriginal) {
    return {
      isStale: true,
      currentText,
      reason: 'stale_target'
    };
  }

  return {
    isStale: false,
    currentText
  };
}
