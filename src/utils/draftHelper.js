/**
 * Utility helper for matching and replacing AI bullet rewrites in original resume text.
 * Implements exact match, whitespace-normalized match, and token-sequence fuzzy fallback.
 */

/**
 * Escapes regex special characters in a string.
 */
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Attempts to apply a single bullet rewrite suggestion to raw resume text.
 * 
 * @param {string} rawText - Original raw text extracted from PDF/DOCX.
 * @param {string} original - Original bullet text from AI suggestion.
 * @param {string} improved - Rewritten bullet text from AI suggestion.
 * @returns {{ success: boolean, updatedText: string, matchedSubstring?: string, error?: string }}
 */
export function applySingleRewrite(rawText, original, improved) {
  if (!rawText || !original || !improved) {
    return {
      success: false,
      updatedText: rawText || '',
      error: "Couldn't locate this line in your original text — use Copy instead"
    };
  }

  const cleanOrig = original.trim();
  const cleanImp = improved.trim();

  // Strategy 1: Exact Match
  if (rawText.includes(cleanOrig)) {
    return {
      success: true,
      updatedText: rawText.replace(cleanOrig, cleanImp),
      matchedSubstring: cleanOrig
    };
  }

  // Strategy 2: Whitespace-Normalized Regex Match
  // Replace spaces/tabs/newlines in original text with flexible \s+ pattern
  const strippedOrig = cleanOrig.replace(/^[•◦▪\u2022\u25e6\u25aa\u25cf\u2023\u2043\u2219\-\*\s]+/, '');
  const escapedWords = strippedOrig.split(/\s+/).filter(Boolean).map(escapeRegex);

  if (escapedWords.length > 0) {
    // Build regex pattern matching words separated by any whitespace/newlines
    const flexPattern = escapedWords.join('[\\s\\n\\r]+');
    const flexRegex = new RegExp(`(?:[•◦▪\\u2022\\u25e6\\u25aa\\u25cf\\u2023\\u2043\\u2219\\-\\s]*)${flexPattern}`, 'i');
    const flexMatch = rawText.match(flexRegex);

    if (flexMatch && flexMatch[0]) {
      const matchText = flexMatch[0];
      // Preserve leading bullet character if present in original raw match
      const leadingBullet = matchText.match(/^[•◦▪\u2022\u25e6\u25aa\u25cf\u2023\u2043\u2219\-\*]\s*/);
      const replacement = leadingBullet ? `${leadingBullet[0]}${cleanImp}` : cleanImp;

      return {
        success: true,
        updatedText: rawText.replace(matchText, replacement),
        matchedSubstring: matchText
      };
    }
  }

  // Strategy 3: Token-Sequence / Boundary Substring Match
  // Match using first 3 words and last 3 words of the target bullet
  const tokens = strippedOrig.split(/\s+/).filter((t) => t.length > 2);
  if (tokens.length >= 4) {
    const head = escapeRegex(tokens.slice(0, 2).join(' '));
    const tail = escapeRegex(tokens.slice(-2).join(' '));
    const tokenRegex = new RegExp(`${head}[\\s\\S]{1,250}?${tail}`, 'i');
    const tokenMatch = rawText.match(tokenRegex);

    if (tokenMatch && tokenMatch[0]) {
      return {
        success: true,
        updatedText: rawText.replace(tokenMatch[0], cleanImp),
        matchedSubstring: tokenMatch[0]
      };
    }
  }

  // Fallback: Match failed
  return {
    success: false,
    updatedText: rawText,
    error: "Couldn't locate this line in your original text — use Copy instead"
  };
}

/**
 * Computes the full improved draft text given raw resume text, rewrite suggestions,
 * and a set/array of accepted suggestion indices. Also returns an object mapping
 * suggestion index to matching failure status.
 * 
 * @param {string} rawText - Original resume text.
 * @param {Array<{original: string, improved: string}>} suggestions - AI rewrite suggestions.
 * @param {Set<number>|Array<number>} acceptedIndices - Indices of accepted suggestions.
 * @returns {{
 *   draftText: string,
 *   appliedCount: number,
 *   failedIndices: Record<number, string>
 * }}
 */
export function computeImprovedDraft(rawText, suggestions = [], acceptedIndices = new Set()) {
  let currentText = rawText || '';
  let appliedCount = 0;
  const failedIndices = {};
  const acceptedSet = acceptedIndices instanceof Set ? acceptedIndices : new Set(acceptedIndices);

  suggestions.forEach((sug, idx) => {
    if (acceptedSet.has(idx) && sug?.original && sug?.improved) {
      const result = applySingleRewrite(currentText, sug.original, sug.improved);
      if (result.success) {
        currentText = result.updatedText;
        appliedCount++;
      } else {
        failedIndices[idx] = result.error || "Couldn't locate this line in your original text — use Copy instead";
      }
    }
  });

  return {
    draftText: currentText,
    appliedCount,
    failedIndices
  };
}
