import {
  createExperienceEntry,
  createEducationEntry,
  createSkillCategory,
  createProjectEntry,
  generateStableId,
  normalizeCanonicalResume
} from '../models/canonicalResume.js';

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
  /^publications$/i,
  /^(?:personal\s+)?statement$/i,
  /^where\s+i(?:'ve|'ve\s+been)$/i,
  /^(?:technical\s+)?toolbox$/i,
  /^accolades$/i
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

  // All-caps short line check (3-35 chars, letters and spaces only, not candidate name, no contact info)
  if (
    trimmed.length >= 3 &&
    trimmed.length <= 35 &&
    trimmed === trimmed.toUpperCase() &&
    /^[A-Z][A-Z\s&/'-]+$/.test(trimmed) &&
    !trimmed.includes('@') &&
    !/\d/.test(trimmed)
  ) {
    const words = trimmed.split(/\s+/);
    return words.some((w) => KNOWN_SECTION_KEYWORDS.includes(w)) || trimmed.length <= 30;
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
    const isBullet = /^[•◦▪\u2022\u25e6\u25aa\u25cf\u2023\u2043\u2219\-*]\s*/.test(trimmed) || /^\d+[.)]\s+/.test(trimmed);
    const bulletText = isBullet
      ? trimmed.replace(/^[•◦▪\u2022\u25e6\u25aa\u25cf\u2023\u2043\u2219\-*]\s*/, '').replace(/^\d+[.)]\s+/, '')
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

/**
 * Normalizes a raw section title to a recognized canonical section type.
 * 
 * @param {string} title - Section title from resume
 * @returns {'summary' | 'experience' | 'education' | 'skills' | 'projects' | 'certifications' | 'achievements' | 'custom'}
 */
export function normalizeSectionType(title) {
  if (!title || typeof title !== 'string') return 'custom';
  const clean = title.trim().toLowerCase();

  if (/(?:summary|profile|about\s*me|personal\s*statement|objective|overview)/i.test(clean)) {
    return 'summary';
  }
  if (/(?:experience|employment|work\s*history|professional\s*background|where\s*i(?:'ve|'ve\s*been))/i.test(clean)) {
    return 'experience';
  }
  if (/(?:education|academic|degrees|qualifications)/i.test(clean)) {
    return 'education';
  }
  if (/(?:skills|competencies|technologies|technical\s*stack|tools|toolbox|stack)/i.test(clean)) {
    return 'skills';
  }
  if (/(?:projects|portfolio|personal\s*projects|open\s*source)/i.test(clean)) {
    return 'projects';
  }
  if (/(?:certifications|licenses|credentials|accreditations)/i.test(clean)) {
    return 'certifications';
  }
  if (/(?:achievements|awards|honors|accolades)/i.test(clean)) {
    return 'achievements';
  }

  return 'custom';
}

/**
 * Parses raw resume text into the validated, renderer-independent CanonicalResume model.
 * Adheres strictly to conservative extraction: never fabricates missing dates, locations, or metrics.
 * 
 * @param {string} rawText - Unstructured resume text extracted from document
 * @param {Object} [options={}] - Optional metadata (fileName, etc.)
 * @returns {import('../models/canonicalResume').CanonicalResume}
 */
export function parseToCanonicalResume(rawText, options = {}) {
  const cleanedText = stripPageArtifacts(rawText || '');
  const lines = cleanedText.split('\n');
  const fileName = options.fileName || options.sourceFileName || '';

  const name = extractCandidateName(cleanedText, fileName);

  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i;
  const phoneRegex = /(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/;
  const linkedinRegex = /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i;
  const githubRegex = /(?:https?:\/\/)?(?:www\.)?github\.com\/[a-zA-Z0-9_-]+/i;
  const urlRegex = /(?:https?:\/\/)?(?:www\.)?[a-zA-Z0-9][-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b(?:[-a-zA-Z0-9()@:%_+.~#?&//=]*)/i;

  let email = '';
  let phone = '';
  let linkedin = '';
  let github = '';
  let website = '';
  const otherLinks = [];
  let rawLocation = '';

  // 1. Group lines into sections
  const sectionBlocks = [];
  let currentBlock = {
    title: 'HEADER',
    type: 'header',
    lines: []
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (isSectionHeader(trimmed)) {
      if (currentBlock.lines.length > 0) {
        sectionBlocks.push(currentBlock);
      }
      currentBlock = {
        title: trimmed,
        type: normalizeSectionType(trimmed),
        lines: []
      };
    } else {
      currentBlock.lines.push(trimmed);
    }
  }

  if (currentBlock.lines.length > 0) {
    sectionBlocks.push(currentBlock);
  }

  // 2. Extract Basics from HEADER block (or top lines)
  const headerBlock = sectionBlocks.find((b) => b.type === 'header');
  const headerLines = headerBlock ? headerBlock.lines : lines.slice(0, 10).map((l) => l.trim()).filter(Boolean);

  headerLines.forEach((line) => {
    // Email
    if (!email) {
      const match = line.match(emailRegex);
      if (match) email = match[0];
    }
    // Phone
    if (!phone) {
      const match = line.match(phoneRegex);
      if (match) phone = match[0];
    }
    // LinkedIn
    if (!linkedin) {
      const match = line.match(linkedinRegex);
      if (match) linkedin = match[0];
    }
    // GitHub
    if (!github) {
      const match = line.match(githubRegex);
      if (match) github = match[0];
    }
    // Website / Other Links
    const parts = line.split(/[|•·]/).map((p) => p.trim()).filter(Boolean);
    parts.forEach((p) => {
      if (urlRegex.test(p) && !p.includes('linkedin.com') && !p.includes('github.com') && !emailRegex.test(p)) {
        if (!website) {
          website = p;
        } else if (!otherLinks.includes(p)) {
          otherLinks.push(p);
        }
      }
      // Check for Location patterns: "City, State" or "City, Country"
      if (!rawLocation && /^[A-Z][a-zA-Z\s.-]+,\s*[A-Z]{2,}(?:\s+\d{5})?$/i.test(p) && !emailRegex.test(p) && !phoneRegex.test(p)) {
        rawLocation = p;
      }
    });
  });

  // Location breakdown
  let city = '';
  let state = '';
  let country = '';
  if (rawLocation && rawLocation.includes(',')) {
    const locParts = rawLocation.split(',').map((s) => s.trim());
    city = locParts[0] || '';
    state = locParts[1] || '';
    if (locParts.length > 2) country = locParts[2] || '';
  }

  // 3. Build Canonical Sections
  let summaryText = '';
  const experience = [];
  const education = [];
  const skills = [];
  const projects = [];
  const certifications = [];
  const achievements = [];
  const customSections = [];

  const isBulletLine = (line) => /^[•◦▪\u2022\u25e6\u25aa\u25cf\u2023\u2043\u2219\-*]\s*/.test(line) || /^\d+[.)]\s+/.test(line);
  const cleanBullet = (line) => line.replace(/^[•◦▪\u2022\u25e6\u25aa\u25cf\u2023\u2043\u2219\-*]\s*/, '').replace(/^\d+[.)]\s+/, '').trim();

  const dateRangeRegex = /\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{4})\s*[-–—to]+\s*((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{4}|present|current)\b/i;

  sectionBlocks.forEach((block) => {
    if (block.type === 'header') return;

    // --- SUMMARY ---
    if (block.type === 'summary') {
      const blockText = block.lines.join(' ').trim();
      if (blockText) {
        summaryText = summaryText ? `${summaryText}\n\n${blockText}` : blockText;
      }
      return;
    }

    // --- EXPERIENCE ---
    if (block.type === 'experience') {
      let currentExp = null;

      block.lines.forEach((line) => {
        const isBullet = isBulletLine(line);

        if (!isBullet) {
          // Intercept standalone location line (e.g. "Austin, TX") right below role/company
          if (currentExp && !currentExp.location && currentExp.bullets.length === 0 &&
              /^[A-Z][a-zA-Z\s.-]+,\s*[A-Z]{2,}(?:\s+\d{5})?$/i.test(line)) {
            currentExp.location = line;
            return;
          }

          // Intercept standalone date line (e.g. "2024 - Present") right below role/company
          if (currentExp && !currentExp.startDate && currentExp.bullets.length === 0 && dateRangeRegex.test(line)) {
            const dateMatch = line.match(dateRangeRegex);
            if (dateMatch) {
              currentExp.startDate = dateMatch[1] || '';
              currentExp.endDate = dateMatch[2] || '';
              currentExp.isCurrent = /present|current/i.test(currentExp.endDate);
              return;
            }
          }

          // Check if line indicates a new experience entry (subheading)
          const hasDates = dateRangeRegex.test(line) || /\b(19|20)\d{2}\b/.test(line);
          const hasTitleWords = /\b(engineer|developer|manager|lead|director|intern|specialist|analyst|designer|consultant|officer|founder)\b/i.test(line);

          if (hasDates || hasTitleWords || !currentExp) {
            if (currentExp && (currentExp.company || currentExp.role || currentExp.bullets.length > 0)) {
              experience.push(createExperienceEntry(currentExp));
            }

            let role;
            let company = '';
            let startDate = '';
            let endDate = '';
            let isCurrent = false;
            let location = '';

            // Extract date range
            const dateMatch = line.match(dateRangeRegex);
            let titleText = line;
            if (dateMatch) {
              startDate = dateMatch[1] || '';
              endDate = dateMatch[2] || '';
              isCurrent = /present|current/i.test(endDate);
              titleText = line.replace(dateMatch[0], '').replace(/[()]/g, '').trim();
            }

            // Extract role & company from delimiters (e.g. "Role - Company" or "Role at Company")
            if (/\s+[-–—|]\s+/.test(titleText)) {
              const parts = titleText.split(/\s+[-–—|]\s+/);
              role = parts[0]?.trim() || '';
              company = parts[1]?.trim() || '';
            } else if (/\s+(?:at|@)\s+/i.test(titleText)) {
              const parts = titleText.split(/\s+(?:at|@)\s+/i);
              role = parts[0]?.trim() || '';
              company = parts[1]?.trim() || '';
            } else {
              role = titleText;
            }

            currentExp = {
              company,
              role,
              location,
              startDate,
              endDate,
              isCurrent,
              bullets: []
            };
            return;
          }
        }

        // Bullet line or continued responsibility text
        if (currentExp) {
          const bulletText = cleanBullet(line);
          if (bulletText) {
            currentExp.bullets.push(bulletText);
          }
        } else {
          // Fallback experience if no header was found first
          currentExp = {
            company: '',
            role: '',
            location: '',
            startDate: '',
            endDate: '',
            isCurrent: false,
            bullets: [cleanBullet(line)]
          };
        }
      });

      if (currentExp && (currentExp.company || currentExp.role || currentExp.bullets.length > 0)) {
        experience.push(createExperienceEntry(currentExp));
      }
      return;
    }

    // --- EDUCATION ---
    if (block.type === 'education') {
      let currentEdu = null;

      block.lines.forEach((line) => {
        const isBullet = isBulletLine(line);

        if (!isBullet) {
          // If line is a GPA line for the current education entry
          const gpaMatch = line.match(/GPA[:\s]+([0-4](?:\.\d{1,3})?)/i);
          if (currentEdu && gpaMatch && (currentEdu.institution || currentEdu.degree)) {
            currentEdu.gpa = gpaMatch[1];
            return;
          }

          if (currentEdu && (currentEdu.institution || currentEdu.degree)) {
            education.push(createEducationEntry(currentEdu));
          }

          let institution;
          let degree = '';
          let field = '';
          let startDate = '';
          let endDate = '';
          let gpa = '';

          // GPA check
          if (gpaMatch) {
            gpa = gpaMatch[1];
          }

          // Dates check
          const dateMatch = line.match(dateRangeRegex) || line.match(/\b((?:19|20)\d{2})\b/);
          let textWithoutDates = line;
          if (dateMatch) {
            endDate = dateMatch[2] || dateMatch[1] || '';
            textWithoutDates = line.replace(dateMatch[0], '').replace(/[()]/g, '').trim();
          }

          if (/\s+[-–—|]\s+/.test(textWithoutDates)) {
            const parts = textWithoutDates.split(/\s+[-–—|]\s+/);
            institution = parts[0]?.trim() || '';
            degree = parts[1]?.trim() || '';
          } else {
            institution = textWithoutDates;
          }

          currentEdu = {
            institution,
            degree,
            field,
            location: '',
            startDate,
            endDate,
            gpa,
            details: []
          };
        } else if (currentEdu) {
          currentEdu.details.push(cleanBullet(line));
        }
      });

      if (currentEdu && (currentEdu.institution || currentEdu.degree)) {
        education.push(createEducationEntry(currentEdu));
      }
      return;
    }

    // --- SKILLS ---
    if (block.type === 'skills') {
      block.lines.forEach((line) => {
        if (line.includes(':')) {
          const parts = line.split(':');
          const category = parts[0].trim();
          const skillList = parts[1]
            .split(/[,•|·]/)
            .map((s) => s.trim())
            .filter(Boolean);

          if (skillList.length > 0) {
            skills.push(createSkillCategory({ category, skills: skillList }));
          }
        } else {
          const skillList = line
            .split(/[,•|·]/)
            .map((s) => cleanBullet(s).trim())
            .filter(Boolean);

          if (skillList.length > 0) {
            skills.push(createSkillCategory({ category: 'Core Skills', skills: skillList }));
          }
        }
      });
      return;
    }

    // --- PROJECTS ---
    if (block.type === 'projects') {
      let currentProj = null;

      block.lines.forEach((line) => {
        const isBullet = isBulletLine(line);

        if (!isBullet) {
          // If current project exists without description or bullets, this line is its narrative description
          if (currentProj && !currentProj.description && currentProj.bullets.length === 0) {
            currentProj.description = line;
            return;
          }

          if (currentProj && currentProj.name) {
            projects.push(createProjectEntry(currentProj));
          }

          let name = line;
          const technologies = [];

          // Detect technologies in parentheses: "Project Name (React, Node.js)"
          const techMatch = line.match(/\(([^)]+)\)/);
          if (techMatch) {
            name = line.replace(techMatch[0], '').trim();
            techMatch[1].split(/[,|]/).forEach((t) => {
              const cleanTech = t.trim();
              if (cleanTech) technologies.push(cleanTech);
            });
          }

          currentProj = {
            name,
            description: '',
            technologies,
            links: [],
            bullets: []
          };
        } else if (currentProj) {
          currentProj.bullets.push(cleanBullet(line));
        }
      });

      if (currentProj && currentProj.name) {
        projects.push(createProjectEntry(currentProj));
      }
      return;
    }

    // --- CERTIFICATIONS ---
    if (block.type === 'certifications') {
      block.lines.forEach((line, idx) => {
        const text = cleanBullet(line);
        if (text) {
          certifications.push({
            id: generateStableId('cert', `${text}_${idx}`),
            name: text,
            issuer: '',
            date: '',
            url: ''
          });
        }
      });
      return;
    }

    // --- ACHIEVEMENTS ---
    if (block.type === 'achievements') {
      block.lines.forEach((line, idx) => {
        const text = cleanBullet(line);
        if (text) {
          achievements.push({
            id: generateStableId('ach', `${text}_${idx}`),
            text
          });
        }
      });
      return;
    }

    // --- CUSTOM SECTIONS ---
    const customItems = block.lines.map((line, idx) => ({
      id: generateStableId('item', `${block.title}_${idx}_${line}`),
      text: cleanBullet(line)
    }));

    customSections.push({
      id: generateStableId('sec', block.title),
      title: block.title,
      type: block.lines.some(isBulletLine) ? 'bullets' : 'paragraphs',
      items: customItems
    });
  });

  const words = cleanedText.trim().split(/\s+/).filter(Boolean);

  return normalizeCanonicalResume({
    id: generateStableId('doc', `${name}_${fileName}`),
    basics: {
      name,
      email,
      phone,
      location: {
        city,
        state,
        country,
        raw: rawLocation
      },
      website,
      linkedin,
      github,
      otherLinks
    },
    summary: {
      id: generateStableId('sum', summaryText),
      text: summaryText
    },
    experience,
    education,
    skills,
    projects,
    certifications,
    achievements,
    customSections,
    metadata: {
      parsedAt: new Date().toISOString(),
      sourceFileName: fileName,
      rawCharCount: cleanedText.length,
      rawWordCount: words.length
    }
  });
}


