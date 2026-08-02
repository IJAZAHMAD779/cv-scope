/**
 * List of weak phrases commonly found in resumes.
 */
export const WEAK_PHRASES = [
  'responsible for',
  'worked on',
  'helped with',
  'assisted in',
  'assisted with',
  'handled',
  'in charge of',
  'duties included',
  'participated in',
  'tasked with',
  'involved in',
  'attempted to',
  'served as',
  'looked after',
  'did'
];

/**
 * List of strong action verbs for resume bullets.
 */
export const STRONG_ACTION_VERBS = [
  'led',
  'built',
  'designed',
  'launched',
  'created',
  'developed',
  'architected',
  'managed',
  'spearheaded',
  'engineered',
  'implemented',
  'increased',
  'reduced',
  'optimized',
  'achieved',
  'drove',
  'generated',
  'streamlined',
  'transformed',
  'directed'
];

/**
 * Expected resume sections to search for.
 */
export const EXPECTED_SECTIONS = [
  'Summary',
  'Experience',
  'Education',
  'Skills',
  'Projects',
  'Achievements'
];

/**
 * Analyzes resume text and returns quantitative rule-based feedback metrics.
 * Designed to handle both formatted text and single flattened continuous strings.
 * 
 * @param {string} text - Extracted raw text from a resume PDF/DOCX.
 * @returns {{
 *   wordCount: number,
 *   hasEmail: boolean,
 *   hasPhone: boolean,
 *   quantifiedBullets: number,
 *   totalBullets: number,
 *   weakVerbCount: number,
 *   sectionsFound: string[],
 *   missingSections: string[]
 * }}
 */
export function analyzeResume(text) {
  if (!text || typeof text !== 'string') {
    return {
      wordCount: 0,
      hasEmail: false,
      hasPhone: false,
      quantifiedBullets: 0,
      totalBullets: 0,
      weakVerbCount: 0,
      sectionsFound: [],
      missingSections: [...EXPECTED_SECTIONS]
    };
  }

  // 1. Word Count
  const words = text.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  // 2. Email Detection Regex
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i;
  const hasEmail = emailRegex.test(text);

  // 3. Phone Detection Regex
  const phoneRegex = /(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/;
  const hasPhone = phoneRegex.test(text);

  // 4. Bullet Detection for Flattened & Standard Text
  // Split on bullet characters: •, ◦, ▪, and unicode bullet variants (\u2022, \u25e6, \u25aa, \u25cf, etc.)
  const bulletSymbolRegex = /[•◦▪\u2022\u25e6\u25aa\u25cf\u2023\u2043\u2219]/;
  const rawChunks = text.split(bulletSymbolRegex);

  // The first chunk is text preceding the first bullet, so skip it
  const bulletChunks = rawChunks
    .slice(1)
    .map((chunk) => chunk.trim().slice(0, 300))
    .filter(Boolean);

  // Log bullet extraction sanity check
  console.log(`[Resume Analyzer] Found ${bulletChunks.length} bullet chunk(s).`);
  console.log('[Resume Analyzer] First 5 bullet chunks:', bulletChunks.slice(0, 5));

  const totalBullets = bulletChunks.length;

  // Regex to detect numbers/metrics in bullet points (e.g. 50%, $10k, 100+, 200)
  const metricRegex = /\d+(?:[\.,]\d+)?%?|\$\d+(?:[\.,]\d+)?[kKmMbB]?|\b\d+\b/;
  let quantifiedBullets = 0;

  bulletChunks.forEach((chunk) => {
    if (metricRegex.test(chunk)) {
      quantifiedBullets++;
    }
  });

  // 5. Weak Phrase Count
  let weakVerbCount = 0;
  WEAK_PHRASES.forEach((phrase) => {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const weakRegex = new RegExp(`\\b${escaped}\\b`, 'gi');
    const matches = text.match(weakRegex);
    if (matches) {
      weakVerbCount += matches.length;
    }
  });

  // 6. Section Headers Detection using word-boundary matching anywhere in text
  const sectionsFound = [];
  const missingSections = [];

  EXPECTED_SECTIONS.forEach((section) => {
    const sectionRegex = new RegExp(`\\b${section}\\b`, 'i');
    if (sectionRegex.test(text)) {
      sectionsFound.push(section);
    } else {
      missingSections.push(section);
    }
  });

  return {
    wordCount,
    hasEmail,
    hasPhone,
    quantifiedBullets,
    totalBullets,
    weakVerbCount,
    sectionsFound,
    missingSections
  };
}
