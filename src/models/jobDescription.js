/**
 * Structured Job Description Model & Schema Definition
 * 
 * Defines the unified, deterministic representation of job requirements,
 * qualifications, skills, and experience criteria parsed from job descriptions.
 */

export const JOB_DESCRIPTION_SCHEMA_VERSION = '1.0.0';

let jdCounter = 0;

/**
 * Generates a unique JD entity ID.
 */
export function generateJdId(prefix = 'jd') {
  jdCounter += 1;
  return `${prefix}-${Date.now()}-${jdCounter}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Creates a structured requirement item.
 * 
 * @param {Object} params
 * @param {string} [params.id]
 * @param {string} params.text - Requirement description or label
 * @param {string} [params.category='general']
 * @param {boolean} [params.required=true] - Required vs preferred
 * @param {number|null} [params.years=null] - Minimum years if applicable
 * @returns {Object}
 */
export function createJobRequirementItem({
  id = generateJdId('req'),
  text = '',
  category = 'general',
  required = true,
  years = null
} = {}) {
  return {
    id,
    text: (text || '').trim(),
    category,
    required: Boolean(required),
    years: typeof years === 'number' ? years : null
  };
}

/**
 * Creates a structured JobDescription object with standardized defaults.
 * 
 * @param {Object} [overrides={}]
 * @returns {Object} JobDescription
 */
export function createJobDescription(overrides = {}) {
  const rawText = typeof overrides.rawText === 'string' ? overrides.rawText : '';
  const normalizedText = typeof overrides.normalizedText === 'string' ? overrides.normalizedText : '';

  return {
    id: overrides.id || generateJdId('jd'),
    version: JOB_DESCRIPTION_SCHEMA_VERSION,
    rawText,
    normalizedText,
    title: overrides.title || '',
    company: overrides.company || '',
    skills: Array.isArray(overrides.skills) ? [...overrides.skills] : [],
    tools: Array.isArray(overrides.tools) ? [...overrides.tools] : [],
    technologies: Array.isArray(overrides.technologies) ? [...overrides.technologies] : [],
    requiredQualifications: Array.isArray(overrides.requiredQualifications)
      ? [...overrides.requiredQualifications]
      : [],
    preferredQualifications: Array.isArray(overrides.preferredQualifications)
      ? [...overrides.preferredQualifications]
      : [],
    responsibilities: Array.isArray(overrides.responsibilities) ? [...overrides.responsibilities] : [],
    experienceRequirements: {
      minYears: typeof overrides.experienceRequirements?.minYears === 'number'
        ? overrides.experienceRequirements.minYears
        : 0,
      text: overrides.experienceRequirements?.text || ''
    },
    educationRequirements: {
      degreeLevel: overrides.educationRequirements?.degreeLevel || '',
      field: overrides.educationRequirements?.field || '',
      text: overrides.educationRequirements?.text || ''
    },
    certifications: Array.isArray(overrides.certifications) ? [...overrides.certifications] : [],
    keywords: Array.isArray(overrides.keywords) ? [...overrides.keywords] : [],
    metadata: overrides.metadata && typeof overrides.metadata === 'object'
      ? { ...overrides.metadata }
      : { wordCount: rawText ? rawText.trim().split(/\s+/).length : 0 }
  };
}
