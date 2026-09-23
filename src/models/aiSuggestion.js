/**
 * Formal AI Suggestion Data Model & Canonical Adapter
 * 
 * Provides structured suggestion entities that deterministically target
 * canonical resume sections and items using stable entity and bullet IDs.
 */

export const SUGGESTION_STATUS = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  STALE: 'stale',
  INVALID: 'invalid'
};

export const SUGGESTION_TYPE = {
  REWRITE: 'rewrite',
  ADD: 'add',
  REMOVE: 'remove'
};

export const SUGGESTION_CATEGORY = {
  IMPACT: 'impact',
  CLARITY: 'clarity',
  ACTION_VERB: 'action_verb',
  BREVITY: 'brevity',
  GENERAL: 'general'
};

let suggestionCounter = 0;

/**
 * Generates a unique suggestion ID.
 */
export function generateSuggestionId() {
  suggestionCounter += 1;
  return `sug-${Date.now()}-${suggestionCounter}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Creates a formal AISuggestion object.
 * 
 * @param {Object} params
 * @param {string} [params.id]
 * @param {string} [params.type='rewrite']
 * @param {Object} params.target - { section, entityId, field, bulletId }
 * @param {string} params.originalText - Current text at the target
 * @param {string} params.suggestedText - Proposed replacement text
 * @param {string} [params.reason=''] - Rationale for the suggestion
 * @param {string} [params.category='general']
 * @param {number|null} [params.confidence=null]
 * @param {string} [params.status='pending']
 * @param {string} [params.context=''] - Human-readable label (e.g. "Experience: Acme Corp")
 * @returns {Object} AISuggestion
 */
export function createAISuggestion({
  id = generateSuggestionId(),
  type = SUGGESTION_TYPE.REWRITE,
  target,
  originalText = '',
  suggestedText = '',
  reason = '',
  category = SUGGESTION_CATEGORY.GENERAL,
  confidence = null,
  status = SUGGESTION_STATUS.PENDING,
  context = ''
} = {}) {
  return {
    id,
    type,
    target: target ? { ...target } : null,
    originalText,
    suggestedText,
    reason,
    category,
    confidence: typeof confidence === 'number' ? confidence : null,
    status,
    context,
    createdAt: new Date().toISOString()
  };
}

/**
 * Normalizes text for lenient matching against canonical bullets
 * while stripping common bullet prefixes.
 */
function normalizeText(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .trim()
    .replace(/^[•◦▪\u2022\u25e6\u25aa\u25cf\u2023\u2043\u2219\-*]\s*/, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Maps raw AI rewrite suggestions (e.g. { original, improved, reason })
 * to deterministic canonical AISuggestion objects using stable IDs.
 * 
 * Guarantees:
 * - Deterministic entityId and bulletId resolution.
 * - Exact or normalized text matching to locate canonical targets.
 * - Prevents duplicate pending suggestions targeting the exact same entity with identical text.
 * - Rejects unmatchable items without forging fake IDs.
 * 
 * @param {Array<Object>} rawRewrites - Array of { original, improved, reason, category }
 * @param {Object} canonicalResume - The canonical resume to match against
 * @returns {Array<Object>} Array of valid AISuggestion objects
 */
export function mapRewriteSuggestionsToCanonical(rawRewrites, canonicalResume) {
  if (!Array.isArray(rawRewrites) || !canonicalResume) {
    return [];
  }

  const suggestions = [];
  const assignedBulletIds = new Set();
  const seenFingerprints = new Set();

  for (const raw of rawRewrites) {
    const original = raw?.original || raw?.original_bullet || raw?.before || raw?.bullet || '';
    const improved = raw?.improved || raw?.improved_bullet || raw?.after || raw?.rewrite || '';
    const reason = raw?.reason || raw?.explanation || raw?.why || 'Improves clarity and measurable impact.';
    const category = raw?.category || SUGGESTION_CATEGORY.IMPACT;

    if (!original.trim() || !improved.trim()) {
      continue;
    }

    const normOriginal = normalizeText(original);
    let matchedTarget = null;
    let contextLabel = '';
    let actualOriginalText = original.trim();

    // 1. Search in Experience bullets
    if (Array.isArray(canonicalResume.experience)) {
      for (const exp of canonicalResume.experience) {
        if (!Array.isArray(exp.bullets)) continue;
        for (const b of exp.bullets) {
          if (assignedBulletIds.has(b.id)) continue;

          const normBullet = normalizeText(b.text);
          if (
            normBullet &&
            normOriginal &&
            (normBullet === normOriginal ||
              normBullet.includes(normOriginal) ||
              normOriginal.includes(normBullet))
          ) {
            matchedTarget = {
              section: 'experience',
              entityId: exp.id,
              field: 'bullet',
              bulletId: b.id
            };
            assignedBulletIds.add(b.id);
            contextLabel = `Experience → ${exp.position || exp.role || 'Position'}${exp.company ? ` at ${exp.company}` : ''}`;
            actualOriginalText = b.text;
            break;
          }
        }
        if (matchedTarget) break;
      }
    }

    // 2. Search in Projects bullets (if not found in experience)
    if (!matchedTarget && Array.isArray(canonicalResume.projects)) {
      for (const proj of canonicalResume.projects) {
        if (!Array.isArray(proj.bullets)) continue;
        for (const b of proj.bullets) {
          if (assignedBulletIds.has(b.id)) continue;

          const normBullet = normalizeText(b.text);
          if (
            normBullet &&
            normOriginal &&
            (normBullet === normOriginal ||
              normBullet.includes(normOriginal) ||
              normOriginal.includes(normBullet))
          ) {
            matchedTarget = {
              section: 'projects',
              entityId: proj.id,
              field: 'bullet',
              bulletId: b.id
            };
            assignedBulletIds.add(b.id);
            contextLabel = `Project → ${proj.name || 'Project'}`;
            actualOriginalText = b.text;
            break;
          }
        }
        if (matchedTarget) break;
      }
    }

    // 3. Search in Summary
    const summaryText = typeof canonicalResume.summary === 'string'
      ? canonicalResume.summary
      : (canonicalResume.summary?.text || '');

    if (!matchedTarget && summaryText.trim()) {
      const normSummary = normalizeText(summaryText);
      if (
        normSummary &&
        normOriginal &&
        (normSummary === normOriginal ||
          normSummary.includes(normOriginal) ||
          normOriginal.includes(normSummary))
      ) {
        matchedTarget = {
          section: 'summary',
          field: 'summary'
        };
        contextLabel = 'Professional Summary';
        actualOriginalText = summaryText;
      }
    }

    // If an entity was deterministically matched:
    if (matchedTarget) {
      // Fingerprint to prevent duplicate pending suggestions on the same target with the same suggestion
      const targetKey = matchedTarget.bulletId || matchedTarget.entityId || matchedTarget.section;
      const fingerprint = `${targetKey}::${improved.trim()}`;

      if (!seenFingerprints.has(fingerprint)) {
        seenFingerprints.add(fingerprint);
        suggestions.push(createAISuggestion({
          type: SUGGESTION_TYPE.REWRITE,
          target: matchedTarget,
          originalText: actualOriginalText,
          suggestedText: improved.trim(),
          reason: reason.trim(),
          category,
          status: SUGGESTION_STATUS.PENDING,
          context: contextLabel
        }));
      }
    }
  }

  return suggestions;
}
