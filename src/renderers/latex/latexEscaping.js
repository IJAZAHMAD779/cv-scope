/**
 * LaTeX Escaping & Typographic Utilities
 * 
 * Provides robust escaping of user-controlled resume content for LaTeX compilation.
 * Prevents LaTeX injection and syntax breakage caused by special TeX characters:
 * & % $ # _ { } ~ ^ \
 * 
 * Also formats typography (smart quotes, dashes) and safe hyperref links.
 */

/**
 * Escapes reserved LaTeX characters in plain text strings.
 * 
 * Order of replacements is critical:
 * 1. Backslash '\' is converted first to avoid escaping subsequent replacement commands.
 * 2. Braces '{' and '}' are escaped.
 * 3. Standard reserved symbols (&, %, $, #, _) are escaped.
 * 4. Tildes and carets (~, ^) are converted to TeX text macros.
 * 
 * @param {string} text - Raw input string
 * @returns {string} LaTeX-safe escaped string
 */
export function escapeLatex(text) {
  if (text === null || text === undefined) {
    return '';
  }
  const str = String(text);
  if (!str) return '';

  return str
    // 1. Temporarily protect raw backslashes with a Unicode Private Use sentinel
    .replace(/\\/g, '\uE000')
    // 2. Curly braces
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    // 3. Reserved characters
    .replace(/&/g, '\\&')
    .replace(/%/g, '\\%')
    .replace(/\$/g, '\\$')
    .replace(/#/g, '\\#')
    .replace(/_/g, '\\_')
    // 4. Tilde and caret
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}')
    // 5. Angular brackets / standard symbols
    .replace(/</g, '\\textless{}')
    .replace(/>/g, '\\textgreater{}')
    // 6. Typographical dashes
    .replace(/\u2013/g, '--')   // en-dash
    .replace(/\u2014/g, '---')  // em-dash
    // 7. Smart single quotes
    .replace(/[\u2018\u2019]/g, "'")
    // 8. Smart double quotes
    .replace(/[\u201C\u201D]/g, '"')
    // 9. Restore backslash as LaTeX macro without corrupting braces
    .replace(/\uE000/g, '\\textbackslash{}');
}



/**
 * Sanitizes and formats a URL for LaTeX \href{url}{display} usage.
 * 
 * @param {string} url - Target URL or email
 * @param {string} [display] - Optional display text (if omitted, cleaned URL is used)
 * @param {boolean} [underline=true] - Whether to wrap display in \underline{}
 * @returns {string} \href{url}{display} LaTeX command
 */
export function formatLatexHref(url, display, underline = true) {
  if (!url) return '';
  const cleanUrl = String(url).trim();
  if (!cleanUrl) return '';

  // Determine effective protocol
  let targetUrl = cleanUrl;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanUrl) && !cleanUrl.startsWith('mailto:')) {
    targetUrl = `mailto:${cleanUrl}`;
  } else if (!/^[a-zA-Z]+:\/\//.test(cleanUrl) && !cleanUrl.startsWith('mailto:') && !cleanUrl.startsWith('tel:')) {
    targetUrl = `https://${cleanUrl}`;
  }

  // Display text: if not provided, strip http/https prefix for cleaner reading
  const displayRaw = display || cleanUrl.replace(/^https?:\/\/(www\.)?/i, '');
  const escapedDisplay = escapeLatex(displayRaw);
  const formattedDisplay = underline ? `\\underline{${escapedDisplay}}` : escapedDisplay;

  // Escape special TeX characters inside the URL argument itself
  const escapedUrl = targetUrl
    .replace(/\\/g, '%5C')
    .replace(/%/g, '\\%')
    .replace(/#/g, '\\#')
    .replace(/_/g, '\\_')
    .replace(/&/g, '\\&')
    .replace(/\{/g, '%7B')
    .replace(/\}/g, '%7D');

  return `\\href{${escapedUrl}}{${formattedDisplay}}`;
}

/**
 * Strips leading bullet symbols from text (•, -, *, etc.) before wrapping in \resumeItem.
 * 
 * @param {string} bulletText - Bullet text line
 * @returns {string} Cleaned text ready for LaTeX escaping
 */
export function stripBulletPrefix(bulletText) {
  if (!bulletText) return '';
  return String(bulletText)
    .replace(/^[•◦▪\u2022\u25e6\u25aa\u25cf\u2023\u2043\u2219*-]\s*/, '')
    .trim();
}
