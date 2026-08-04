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

  // All-caps short line check (3 to 30 chars, e.g. "WORK EXPERIENCE", "PROJECTS")
  if (
    trimmed.length >= 3 &&
    trimmed.length <= 30 &&
    trimmed === trimmed.toUpperCase() &&
    /[A-Z]/.test(trimmed) &&
    !/[.,;:!@#$%^&*()]/g.test(trimmed)
  ) {
    return true;
  }

  return false;
}

/**
 * Parses raw resume text into a structured object for clean formatted UI rendering.
 * 
 * @param {string} rawText - Original or improved resume text.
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
export function parseResumeStructure(rawText) {
  const cleanedText = stripPageArtifacts(rawText || '');
  const lines = cleanedText.split('\n');

  let name = '';
  const contactItems = [];
  const sections = [];

  let currentSection = {
    title: 'HEADER',
    items: []
  };

  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i;
  const phoneRegex = /(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/;
  const urlRegex = /(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/in\/|github\.com\/)[a-zA-Z0-9_-]+/i;

  let isHeaderPhase = true;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) continue;

    // Check if line matches a section header
    if (isSectionHeader(trimmed)) {
      isHeaderPhase = false;
      if (currentSection.items.length > 0 || currentSection.title !== 'HEADER') {
        sections.push(currentSection);
      }
      currentSection = {
        title: trimmed.toUpperCase(),
        items: []
      };
      continue;
    }

    // In header phase (before first section header), extract Candidate Name and Contact details
    if (isHeaderPhase) {
      const containsContact = emailRegex.test(trimmed) || phoneRegex.test(trimmed) || urlRegex.test(trimmed);

      if (!name && !containsContact && trimmed.length < 50 && !/^(resume|cv|curriculum)/i.test(trimmed)) {
        name = trimmed;
        continue;
      }

      if (containsContact) {
        // Extract individual contact tokens
        const parts = trimmed.split(/[\s|•·,]+/).filter(Boolean);
        parts.forEach((part) => {
          if (emailRegex.test(part) || phoneRegex.test(part) || urlRegex.test(part) || part.length < 30) {
            contactItems.push(part);
          }
        });
        continue;
      }
    }

    // Determine item type (bullet point vs subheading vs paragraph)
    const isBullet = /^[•◦▪\u2022\u25e6\u25aa\u25cf\u2023\u2043\u2219\-\*]\s*/.test(trimmed);
    const bulletText = isBullet ? trimmed.replace(/^[•◦▪\u2022\u25e6\u25aa\u25cf\u2023\u2043\u2219\-\*]\s*/, '') : trimmed;

    if (isBullet) {
      currentSection.items.push({ type: 'bullet', text: bulletText });
    } else {
      // Check if line looks like a job title or degree subheading (short, contains date or role)
      const isSubheading =
        trimmed.length < 70 &&
        (/\b(19|20)\d{2}\b/i.test(trimmed) ||
          /\b(present|current|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i.test(trimmed) ||
          /\b(developer|engineer|manager|lead|intern|designer|analyst|specialist|consultant|director|bachelor|master|bs|ms)\b/i.test(trimmed));

      currentSection.items.push({
        type: isSubheading ? 'subheading' : 'paragraph',
        text: trimmed
      });
    }
  }

  if (currentSection.items.length > 0) {
    sections.push(currentSection);
  }

  // Fallback if no header name was found
  if (!name && sections.length > 0 && sections[0].title === 'HEADER' && sections[0].items.length > 0) {
    name = sections[0].items[0].text;
    sections[0].items.shift();
  }

  return {
    name: name || 'CANDIDATE RESUME',
    contactItems,
    sections: sections.filter((sec) => sec.title !== 'HEADER' || sec.items.length > 0)
  };
}
