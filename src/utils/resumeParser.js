/**
 * Resume Parser Utility
 * Parses raw resume text into structured components (Header, Contact, Sections, Bullets)
 * and strips page artifacts like "--- Page 1 ---".
 */

// Regular expressions for detecting standard section headers
const SECTION_HEADER_PATTERNS = [
  /^(?:professional\s+)?summary$/i,
  /^(?:executive\s+)?summary$/i,
  /^(?:about\s+me|profile|personal\s+profile)$/i,
  /^(?:work\s+)?experience$/i,
  /^(?:professional\s+)?experience$/i,
  /^(?:employment\s+history|work\s+history)$/i,
  /^education(?:al\s+background)?$/i,
  /^(?:technical\s+)?skills$/i,
  /^(?:core\s+)?competencies$/i,
  /^(?:key\s+)?projects$/i,
  /^(?:achievements|awards|honors)$/i,
  /^(?:certifications|licenses)$/i,
  /^languages$/i,
  /^publications$/i
];

/**
 * Strips page break artifacts (e.g., "--- Page 1 ---", "Page 2 of 4") from resume text.
 */
export function stripPageArtifacts(text) {
  if (!text) return '';
  return text
    .split('\n')
    .filter((line) => {
      const trimmed = line.trim();
      if (!trimmed) return true; // keep blank lines for paragraph separation
      if (/^---\s*Page\s*\d+\s*---$/i.test(trimmed)) return false;
      if (/^Page\s+\d+\s+(?:of|\/)\s+\d+$/i.test(trimmed)) return false;
      if (/^Page\s+\d+$/i.test(trimmed)) return false;
      return true;
    })
    .join('\n');
}

const KNOWN_SECTION_KEYWORDS = [
  'SUMMARY',
  'PROFILE',
  'EXPERIENCE',
  'HISTORY',
  'EMPLOYMENT',
  'EDUCATION',
  'SKILLS',
  'COMPETENCIES',
  'PROJECTS',
  'ACHIEVEMENTS',
  'AWARDS',
  'HONORS',
  'CERTIFICATIONS',
  'LICENSES',
  'LANGUAGES',
  'PUBLICATIONS',
  'REFERENCES',
  'INTERESTS',
  'VOLUNTEER',
  'AFFILIATIONS',
  'HEADER'
];

/**
 * Checks if a line is a section header.
 */
export function isSectionHeader(line) {
  if (!line || typeof line !== 'string') return false;
  const trimmed = line.trim();

  // Test against section header regex patterns
  for (const pattern of SECTION_HEADER_PATTERNS) {
    if (pattern.test(trimmed)) return true;
  }

  // All-caps short line check that contains a known section keyword
  if (
    trimmed.length >= 3 &&
    trimmed.length <= 35 &&
    trimmed === trimmed.toUpperCase() &&
    /[A-Z]/.test(trimmed) &&
    !/[.,;:!@#$%^&*()]/g.test(trimmed)
  ) {
    const words = trimmed.split(/\s+/);
    return words.some((w) => KNOWN_SECTION_KEYWORDS.includes(w));
  }

  return false;
}

/**
 * Extracts candidate real name from top lines of resume text or filename.
 */
export function extractCandidateName(rawText, fileName = '') {
  const cleanedText = stripPageArtifacts(rawText || '');
  const lines = cleanedText.split('\n').map((l) => l.trim()).filter(Boolean);

  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i;
  const phoneRegex = /(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/;

  for (let i = 0; i < Math.min(lines.length, 6); i++) {
    const line = lines[i];

    if (isSectionHeader(line)) break;
    if (/^(curriculum\s+vitae|resume|cv|page\s+\d+)/i.test(line)) continue;

    // If line contains contact details, extract text before first delimiter/contact
    let candidate = line;
    if (emailRegex.test(candidate) || phoneRegex.test(candidate) || candidate.includes('|') || candidate.includes('•') || candidate.includes('·')) {
      const parts = candidate.split(/[|•·,]/).map((p) => p.trim()).filter(Boolean);
      for (const part of parts) {
        if (!emailRegex.test(part) && !phoneRegex.test(part) && !/http/i.test(part) && part.length >= 2 && part.length <= 50) {
          candidate = part;
          break;
        }
      }
    }

    // Strip trailing job titles if separated by hyphen/dash (e.g. "Jane Doe - Senior Engineer")
    if (/\s+[-–—]\s+/.test(candidate)) {
      candidate = candidate.split(/\s+[-–—]\s+/)[0].trim();
    }

    // Clean leading bullets or symbols
    candidate = candidate.replace(/^[^\w]+/, '').trim();

    if (
      candidate.length >= 2 &&
      candidate.length <= 50 &&
      !emailRegex.test(candidate) &&
      !phoneRegex.test(candidate) &&
      !/^\d+$/.test(candidate) &&
      !/^(email|phone|linkedin|github|address|location|curriculum|resume|cv)/i.test(candidate)
    ) {
      return candidate;
    }
  }

  // Fallback to filename if text parsing didn't yield clean name
  if (fileName && typeof fileName === 'string') {
    const cleanFromFileName = fileName
      .replace(/\.(pdf|docx|doc|txt)$/i, '')
      .replace(/[-_]/g, ' ')
      .replace(/\bresume\b/gi, '')
      .replace(/\bcv\b/gi, '')
      .replace(/\bupdated\b/gi, '')
      .replace(/\bfinal\b/gi, '')
      .replace(/\d+/g, '')
      .trim();

    if (cleanFromFileName && cleanFromFileName.length >= 2) {
      return cleanFromFileName;
    }
  }

  return 'Candidate Resume';
}

/**
 * Parses raw resume text into a structured object for clean formatted UI rendering.
 * 
 * @param {string} rawText - Original or improved resume text.
 * @param {string} fileName - Optional filename for name fallback.
 * @returns {{
 *   name: string,
 *   contactItems: string[],
 *   sections: Array<{
 *     title: string,
 *     items: Array<{
 *       type: 'bullet' | 'paragraph' | 'subheading',
 *       text: string
 *     }>
 *   }>
 * }}
 */
export function parseResumeStructure(rawText, fileName = '') {
  const cleanedText = stripPageArtifacts(rawText || '');
  const lines = cleanedText.split('\n');

  const name = extractCandidateName(cleanedText, fileName);

  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i;
  const phoneRegex = /(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/;
  const urlRegex = /(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/in\/|github\.com\/)[a-zA-Z0-9_-]+/i;

  const contactItems = [];
  const sections = [];
  let currentSection = null;
  let isHeaderPhase = true;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) continue;

    // Check if line matches a section header
    if (isSectionHeader(trimmed)) {
      isHeaderPhase = false;
      if (currentSection && currentSection.items.length > 0) {
        sections.push(currentSection);
      }
      currentSection = {
        title: trimmed.toUpperCase(),
        items: []
      };
      continue;
    }

    if (isHeaderPhase) {
      const trimmedLower = trimmed.toLowerCase();
      const nameLower = name.toLowerCase();

      // Skip if this line is identical or starts with the extracted candidate name
      if (trimmedLower === nameLower || trimmedLower.startsWith(nameLower)) {
        continue;
      }

      const hasContactInfo = emailRegex.test(trimmed) || phoneRegex.test(trimmed) || urlRegex.test(trimmed);
      const isHeaderSubline = trimmed.length < 90 && (trimmed.includes('|') || trimmed.includes('•') || trimmed.includes('·') || hasContactInfo);

      if (isHeaderSubline) {
        const delimiters = /[|•·,]/;
        const parts = delimiters.test(trimmed)
          ? trimmed.split(delimiters).map((p) => p.trim()).filter(Boolean)
          : [trimmed];

        parts.forEach((part) => {
          if (part && !contactItems.includes(part) && part.toLowerCase() !== nameLower && !part.toLowerCase().startsWith(nameLower)) {
            contactItems.push(part);
          }
        });
        continue;
      }
    }

    // Past header phase or general content line
    if (!currentSection) {
      currentSection = {
        title: 'SUMMARY',
        items: []
      };
    }

    // Determine item type (bullet point vs subheading vs paragraph)
    const isBullet = /^[•◦▪\u2022\u25e6\u25aa\u25cf\u2023\u2043\u2219\-\*]\s*/.test(trimmed) || /^\d+[\.\)]\s+/.test(trimmed);
    const bulletText = isBullet
      ? trimmed.replace(/^[•◦▪\u2022\u25e6\u25aa\u25cf\u2023\u2043\u2219\-\*]\s*/, '').replace(/^\d+[\.\)]\s+/, '')
      : trimmed;

    if (isBullet) {
      currentSection.items.push({ type: 'bullet', text: bulletText });
    } else {
      // Check if line looks like a job title, degree, or date range subheading
      const isSubheading =
        trimmed.length < 85 &&
        (/\b(19|20)\d{2}\b/i.test(trimmed) ||
          /\b(present|current|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i.test(trimmed) ||
          /\b(developer|engineer|manager|lead|intern|designer|analyst|specialist|consultant|director|bachelor|master|bs|ms|phd)\b/i.test(trimmed));

      currentSection.items.push({
        type: isSubheading ? 'subheading' : 'paragraph',
        text: trimmed
      });
    }
  }

  if (currentSection && currentSection.items.length > 0) {
    sections.push(currentSection);
  }

  return {
    name,
    contactItems,
    sections
  };
}

