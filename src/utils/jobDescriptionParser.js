/**
 * Job Description Normalization & Parser
 * 
 * Deterministically parses raw job description text into a structured
 * JobDescription model, mapping technology aliases, extracting required vs
 * preferred qualifications, experience requirements, and skill taxonomies.
 */

import { createJobDescription, createJobRequirementItem } from '../models/jobDescription.js';

/**
 * Technology and tool alias dictionary.
 * Maps common variations and acronyms to a unified canonical term.
 */
export const TECH_ALIASES = {
  'js': 'javascript',
  'javascript': 'javascript',
  'ecmascript': 'javascript',

  'ts': 'typescript',
  'typescript': 'typescript',

  'react': 'react',
  'react.js': 'react',
  'reactjs': 'react',

  'node': 'node.js',
  'node.js': 'node.js',
  'nodejs': 'node.js',

  'next': 'next.js',
  'next.js': 'next.js',
  'nextjs': 'next.js',

  'vue': 'vue.js',
  'vue.js': 'vue.js',
  'vuejs': 'vue.js',

  'angular': 'angular',
  'angular.js': 'angular',
  'angularjs': 'angular',

  'postgres': 'postgresql',
  'postgresql': 'postgresql',
  'psql': 'postgresql',

  'mongo': 'mongodb',
  'mongodb': 'mongodb',

  'aws': 'aws',
  'amazon web services': 'aws',

  'gcp': 'gcp',
  'google cloud': 'gcp',
  'google cloud platform': 'gcp',

  'azure': 'azure',
  'microsoft azure': 'azure',

  'docker': 'docker',
  'containerization': 'docker',
  'containers': 'docker',

  'k8s': 'kubernetes',
  'kubernetes': 'kubernetes',

  'rest': 'rest_api',
  'rest api': 'rest_api',
  'rest apis': 'rest_api',
  'restful api': 'rest_api',
  'restful apis': 'rest_api',
  'http api': 'rest_api',
  'http apis': 'rest_api',

  'graphql': 'graphql',

  'ci/cd': 'cicd',
  'cicd': 'cicd',
  'continuous integration': 'cicd',

  'tailwind': 'tailwind_css',
  'tailwindcss': 'tailwind_css',

  'git': 'git',
  'github': 'git',
  'gitlab': 'git',

  'python': 'python',
  'python3': 'python',

  'golang': 'go',
  'go': 'go',

  'rust': 'rust',
  'java': 'java',
  'c++': 'c++',
  'cpp': 'c++',
  'c#': 'c#',
  'csharp': 'c#',
  'sql': 'sql',

  'redis': 'redis',
  'kafka': 'kafka',
  'linux': 'linux'
};

/**
 * Common technical skills dictionary for deterministic keyword identification.
 */
export const COMMON_TECH_SKILLS = [
  'javascript', 'typescript', 'react', 'node.js', 'next.js', 'vue.js', 'angular',
  'html', 'css', 'tailwind_css', 'sass',
  'python', 'java', 'c++', 'c#', 'go', 'rust', 'ruby', 'php',
  'sql', 'postgresql', 'mysql', 'mongodb', 'redis', 'elasticsearch',
  'aws', 'gcp', 'azure', 'docker', 'kubernetes', 'terraform', 'cicd',
  'rest_api', 'graphql', 'grpc', 'microservices', 'git', 'linux', 'agile'
];

/**
 * Normalizes text for matching by collapsing whitespace and punctuation.
 * 
 * @param {string} text
 * @returns {string}
 */
export function normalizeText(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/**
 * Resolves a raw technology or skill term to its canonical alias.
 * 
 * @param {string} term - Raw skill or technology name
 * @returns {string} Canonical term
 */
export function resolveTechAlias(term) {
  if (!term || typeof term !== 'string') return '';
  const clean = term.trim().toLowerCase();
  return TECH_ALIASES[clean] || clean;
}

/**
 * Parses required years of experience from job description text.
 * 
 * @param {string} text
 * @returns {{ minYears: number, text: string }}
 */
export function extractExperienceRequirements(text) {
  if (!text || typeof text !== 'string') {
    return { minYears: 0, text: '' };
  }

  let maxFoundYears = 0;
  let matchedSnippet = '';

  const lines = text.split('\n');
  for (const line of lines) {
    let lineYears = null;

    // 1. Range pattern: "5-7 years of...", "3 to 5 years" -> min is the first number
    const rangeMatch = line.match(/(\d+)\s*(?:to|-)\s*(\d+)\s*(?:years?|yrs?)/i);
    if (rangeMatch) {
      lineYears = parseInt(rangeMatch[1], 10);
    } else {
      // 2. Minimum pattern: "at least 5 years", "minimum of 3 years"
      const minMatch = line.match(/(?:at\s+least|minimum\s*(?:of)?|min\.?)\s*(\d+)\s*(?:\+)?\s*(?:years?|yrs?)/i);
      if (minMatch) {
        lineYears = parseInt(minMatch[1], 10);
      } else {
        // 3. Plus pattern: "4+ years of...", "5+ yrs"
        const plusMatch = line.match(/(\d+)\s*\+\s*(?:years?|yrs?)/i);
        if (plusMatch) {
          lineYears = parseInt(plusMatch[1], 10);
        } else {
          // 4. General years + experience: "3 years of experience", "4 years software engineering experience"
          const expMatch = line.match(/(\d+)\s*(?:years?|yrs?)(?:[^\n.!?]{0,60})?(?:experience|exp)/i);
          if (expMatch) {
            lineYears = parseInt(expMatch[1], 10);
          }
        }
      }
    }

    if (lineYears !== null && !isNaN(lineYears) && lineYears > 0 && lineYears <= 30) {
      if (lineYears > maxFoundYears) {
        maxFoundYears = lineYears;
        matchedSnippet = line.trim();
      }
    }
  }

  return {
    minYears: maxFoundYears,
    text: matchedSnippet
  };
}

/**
 * Parses degree level requirements from job description text.
 * 
 * @param {string} text
 * @returns {{ degreeLevel: string, field: string, text: string }}
 */
export function extractEducationRequirements(text) {
  if (!text || typeof text !== 'string') {
    return { degreeLevel: '', field: '', text: '' };
  }

  let degreeLevel = '';
  let field = '';
  let matchedSnippet = '';

  const lines = text.split('\n');
  for (const line of lines) {
    if (/(?:bachelor[’']?s|b\.?s\.?|b\.?a\.?|undergraduate)\s*(?:degree)?/i.test(line)) {
      degreeLevel = "Bachelor's";
      matchedSnippet = line.trim();
    } else if (/(?:master[’']?s|m\.?s\.?|graduate\s+degree)/i.test(line)) {
      degreeLevel = "Master's";
      matchedSnippet = line.trim();
    } else if (/(?:ph\.?d\.?|doctorate)/i.test(line)) {
      degreeLevel = 'PhD';
      matchedSnippet = line.trim();
    }

    if (/(?:computer\s+science|software\s+engineering|information\s+technology|stem|engineering)/i.test(line)) {
      field = 'Computer Science / Engineering';
      if (!matchedSnippet) matchedSnippet = line.trim();
    }

    if (degreeLevel && field) break;
  }

  return { degreeLevel, field, text: matchedSnippet };
}

/**
 * Extracts skills, tools, and technical terms from job description text.
 * 
 * @param {string} text
 * @returns {{ skills: Array<Object>, tools: Array<Object>, keywords: Array<string> }}
 */
export function extractSkillsAndKeywords(text) {
  if (!text || typeof text !== 'string') {
    return { skills: [], tools: [], keywords: [] };
  }

  const lower = text.toLowerCase();
  const foundSkills = new Set();
  const foundKeywords = new Set();

  // 1. Check against alias dictionary
  Object.keys(TECH_ALIASES).forEach((aliasKey) => {
    const escaped = aliasKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matched = /[+#]/.test(aliasKey)
      ? new RegExp(`(?:^|[\\s,;:(/\\[{<"'])${escaped}(?:$|[\\s,;:)\\/\\<"']|(?:\\.(?:\\s|$))|[!?])`, 'i').test(lower)
      : new RegExp(`(?:^|[\\s,;:(/\\[{<"'])${escaped}(?:$|[\\s,;:)\\/\\<"'.!?])`, 'i').test(lower);

    if (matched) {
      const canonical = TECH_ALIASES[aliasKey];
      foundSkills.add(canonical);
      foundKeywords.add(aliasKey);
    }
  });

  const skillsList = Array.from(foundSkills).map((s) => ({
    name: s,
    normalizedName: s,
    required: true
  }));

  return {
    skills: skillsList,
    tools: skillsList.filter((s) => ['docker', 'kubernetes', 'git', 'aws', 'gcp', 'azure', 'linux', 'cicd'].includes(s.name)),
    keywords: Array.from(foundKeywords)
  };
}

/**
 * Parses raw job description into structured sections and requirements.
 * 
 * @param {string} rawText - Unstructured job description text
 * @returns {Object} JobDescription model
 */
export function parseJobDescription(rawText) {
  if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
    return createJobDescription({
      rawText: '',
      normalizedText: '',
      metadata: { error: 'Empty job description text' }
    });
  }

  const normalized = normalizeText(rawText);
  const lines = normalized.split('\n').map((l) => l.trim()).filter(Boolean);

  let currentSection = 'overview';
  const sectionLines = {
    overview: [],
    requirements: [],
    preferred: [],
    responsibilities: [],
    education: []
  };

  const reqPattern = /^(?:requirements|qualifications|what\s+you\s+need|what\s+we\s+look\s+for|must\s+have|minimum\s+qualifications)/i;
  const prefPattern = /^(?:preferred\s+qualifications|nice\s+to\s+have|bonus\s+points|bonus|preferred\s+skills)/i;
  const respPattern = /^(?:responsibilities|what\s+you'?ll\s+do|the\s+role|role\s+responsibilities|duties)/i;
  const eduPattern = /^(?:education|educational\s+requirements)/i;

  let title = '';
  let company = '';

  // Look for title/company in the first 3 lines
  if (lines.length > 0 && lines[0].length < 80 && !reqPattern.test(lines[0])) {
    title = lines[0];
    if (lines.length > 1 && lines[1].length < 80 && !reqPattern.test(lines[1])) {
      company = lines[1];
    }
  }

  for (const line of lines) {
    const cleanHeader = line.replace(/[:\-#*]/g, '').trim();

    if (prefPattern.test(cleanHeader)) {
      currentSection = 'preferred';
      continue;
    }
    if (reqPattern.test(cleanHeader)) {
      currentSection = 'requirements';
      continue;
    }
    if (respPattern.test(cleanHeader)) {
      currentSection = 'responsibilities';
      continue;
    }
    if (eduPattern.test(cleanHeader)) {
      currentSection = 'education';
      continue;
    }

    if (sectionLines[currentSection]) {
      sectionLines[currentSection].push(line);
    }
  }

  const { skills, tools, keywords } = extractSkillsAndKeywords(normalized);
  const experienceReq = extractExperienceRequirements(normalized);
  const educationReq = extractEducationRequirements(normalized);

  const requiredQualifications = sectionLines.requirements
    .filter((l) => l.length > 10)
    .map((l) => createJobRequirementItem({ text: l, required: true }));

  const preferredQualifications = sectionLines.preferred
    .filter((l) => l.length > 10)
    .map((l) => createJobRequirementItem({ text: l, required: false }));

  const responsibilities = sectionLines.responsibilities
    .filter((l) => l.length > 10)
    .map((l) => createJobRequirementItem({ text: l, category: 'responsibility' }));

  return createJobDescription({
    rawText,
    normalizedText: normalized,
    title,
    company,
    skills,
    tools,
    requiredQualifications,
    preferredQualifications,
    responsibilities,
    experienceRequirements: experienceReq,
    educationRequirements: educationReq,
    keywords
  });
}
