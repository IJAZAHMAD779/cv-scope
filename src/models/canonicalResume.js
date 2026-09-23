/**
 * Canonical Resume Model & Schema Definition
 * 
 * Defines the unified, renderer-independent, serializable resume data structure
 * with deterministic stable IDs, defaults, and runtime validation.
 */

export const SCHEMA_VERSION = '1.0.0';

/**
 * Deterministic 32-bit FNV-1a hash algorithm for stable entity IDs.
 * Generates identical alphanumeric hashes for identical input strings across runtime sessions.
 * 
 * @param {string} str - Content to hash
 * @returns {string} Hexadecimal hash string
 */
export function fnv1aHash(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16);
}

/**
 * Generates a stable, deterministic entity ID.
 * If seedText is provided, produces a deterministic ID: `${prefix}_${hash}`.
 * If seedText is empty, falls back to standard UUID.
 * 
 * @param {string} prefix - Entity prefix (e.g., 'doc', 'exp', 'bullet', 'edu', 'skill', 'proj', 'cert', 'ach', 'sec')
 * @param {string} [seedText=''] - Distinct text content used to anchor the ID deterministically
 * @returns {string} Stable entity ID
 */
export function generateStableId(prefix = 'ent', seedText = '') {
  const cleanSeed = (seedText || '').trim().toLowerCase();
  if (cleanSeed) {
    return `${prefix}_${fnv1aHash(cleanSeed)}`;
  }
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  // Fallback for environments without crypto.randomUUID
  const rand = Math.floor(Math.random() * 0xffffffff).toString(16);
  return `${prefix}_${Date.now().toString(16)}_${rand}`;
}

/**
 * Creates an empty, fully initialized CanonicalResume object with standard defaults.
 * 
 * @param {Object} [overrides={}]
 * @returns {Object} CanonicalResume
 */
export function createEmptyCanonicalResume(overrides = {}) {
  const docId = overrides.id || generateStableId('doc', overrides.basics?.name || 'resume');

  return {
    id: docId,
    version: SCHEMA_VERSION,
    basics: {
      name: overrides.basics?.name || '',
      email: overrides.basics?.email || '',
      phone: overrides.basics?.phone || '',
      location: {
        city: overrides.basics?.location?.city || '',
        state: overrides.basics?.location?.state || '',
        country: overrides.basics?.location?.country || '',
        raw: typeof overrides.basics?.location === 'string'
          ? overrides.basics.location
          : (overrides.basics?.location?.raw || '')
      },
      website: overrides.basics?.website || '',
      linkedin: overrides.basics?.linkedin || '',
      github: overrides.basics?.github || '',
      otherLinks: Array.isArray(overrides.basics?.otherLinks) ? [...overrides.basics.otherLinks] : [],
      links: Array.isArray(overrides.basics?.links) ? [...overrides.basics.links] : [],
      summary: overrides.basics?.summary || ''
    },
    summary: {
      id: overrides.summary?.id || generateStableId('sum', overrides.summary?.text || overrides.basics?.summary || 'summary'),
      text: overrides.summary?.text || overrides.basics?.summary || ''
    },
    experience: Array.isArray(overrides.experience) ? overrides.experience : [],
    education: Array.isArray(overrides.education) ? overrides.education : [],
    skills: Array.isArray(overrides.skills) ? overrides.skills : [],
    projects: Array.isArray(overrides.projects) ? overrides.projects : [],
    certifications: Array.isArray(overrides.certifications) ? overrides.certifications : [],
    achievements: Array.isArray(overrides.achievements) ? overrides.achievements : [],
    customSections: Array.isArray(overrides.customSections) ? overrides.customSections : [],
    metadata: {
      parsedAt: overrides.metadata?.parsedAt || new Date().toISOString(),
      sourceFileName: overrides.metadata?.sourceFileName || '',
      rawCharCount: typeof overrides.metadata?.rawCharCount === 'number' ? overrides.metadata.rawCharCount : 0,
      rawWordCount: typeof overrides.metadata?.rawWordCount === 'number' ? overrides.metadata.rawWordCount : 0
    }
  };
}

/**
 * Creates a validated experience entry with defaults and stable IDs.
 * 
 * @param {Object} [props={}]
 * @returns {Object} CanonicalExperience
 */
export function createExperienceEntry(props = {}) {
  const p = props && typeof props === 'object' ? props : {};
  const seed = `${p.company || ''} ${p.role || ''} ${p.startDate || ''}`;
  const id = p.id || generateStableId('exp', seed || undefined);

  return {
    id,
    company: p.company || '',
    role: p.role || '',
    location: p.location || '',
    startDate: p.startDate || '',
    endDate: p.endDate || '',
    isCurrent: Boolean(p.isCurrent),
    bullets: Array.isArray(p.bullets)
      ? p.bullets.map((b, idx) => {
          if (!b) return null;
          if (typeof b === 'string') {
            return {
              id: generateStableId('bullet', `${id}_${idx}_${b}`),
              text: b
            };
          }
          return {
            id: b.id || generateStableId('bullet', `${id}_${idx}_${b.text || ''}`),
            text: b.text || ''
          };
        }).filter(Boolean)
      : []
  };
}

/**
 * Creates a validated bullet entry with an existing ID or a newly generated stable ID.
 * 
 * @param {string} text - Bullet text content
 * @param {string} [id] - Existing ID if preserving, or empty to generate a new unique ID
 * @returns {{ id: string, text: string }}
 */
export function createBulletEntry(text = '', id = '') {
  return {
    id: id || generateStableId('bullet'),
    text: (text || '').trim()
  };
}

/**
 * Updates a bullet entry in place, guaranteeing that its ID is NEVER recalculated or changed.
 * 
 * @param {{ id: string, text: string }} bullet - Existing bullet object
 * @param {string} newText - New text content
 * @returns {{ id: string, text: string }} Updated bullet with preserved ID
 */
export function updateBulletEntry(bullet, newText) {
  if (!bullet || typeof bullet !== 'object') {
    return createBulletEntry(newText);
  }
  return {
    id: bullet.id,
    text: (newText || '').trim()
  };
}

/**
 * Adds a new bullet to an array of bullets without modifying any existing bullet IDs.
 * 
 * @param {Array<{ id: string, text: string }>} [bullets=[]] - Existing bullet array
 * @param {string} [text=''] - New bullet text
 * @param {string} [id=''] - Optional predefined ID
 * @returns {Array<{ id: string, text: string }>} New array with added bullet
 */
export function addBulletEntry(bullets = [], text = '', id = '') {
  return [...bullets, createBulletEntry(text, id)];
}

/**
 * Removes a bullet from an array by ID, guaranteeing all remaining bullet IDs remain untouched.
 * 
 * @param {Array<{ id: string, text: string }>} [bullets=[]] - Existing bullet array
 * @param {string} bulletId - ID of bullet to remove
 * @returns {Array<{ id: string, text: string }>} Filtered array
 */
export function removeBulletEntry(bullets = [], bulletId) {
  return bullets.filter((b) => b.id !== bulletId);
}

/**
 * Reorders bullets within an array while strictly preserving each bullet's unique ID.
 * 
 * @param {Array<{ id: string, text: string }>} [bullets=[]] - Existing bullet array
 * @param {number} fromIndex - Source index
 * @param {number} toIndex - Destination index
 * @returns {Array<{ id: string, text: string }>} Reordered array with identical IDs
 */
export function reorderBulletEntries(bullets = [], fromIndex, toIndex) {
  if (!Array.isArray(bullets) || fromIndex < 0 || toIndex < 0 || fromIndex >= bullets.length || toIndex >= bullets.length) {
    return [...(bullets || [])];
  }
  const result = [...bullets];
  const [moved] = result.splice(fromIndex, 1);
  result.splice(toIndex, 0, moved);
  return result;
}

/**
 * Creates a validated education entry with defaults.
 * 
 * @param {Object} [props={}]
 * @returns {Object} CanonicalEducation
 */
export function createEducationEntry(props = {}) {
  const p = props && typeof props === 'object' ? props : {};
  const seed = `${p.institution || ''} ${p.degree || ''} ${p.startDate || ''}`;
  return {
    id: p.id || generateStableId('edu', seed || undefined),
    institution: p.institution || '',
    degree: p.degree || '',
    field: p.field || '',
    location: p.location || '',
    startDate: p.startDate || '',
    endDate: p.endDate || '',
    gpa: p.gpa || '',
    details: Array.isArray(p.details) ? [...p.details] : []
  };
}

/**
 * Creates a validated skills category entry.
 * 
 * @param {Object} [props={}]
 * @returns {Object} CanonicalSkillCategory
 */
export function createSkillCategory(props = {}) {
  const p = props && typeof props === 'object' ? props : {};
  const category = p.category || 'General';
  const id = p.id || generateStableId('skill_cat', category);

  return {
    id,
    category,
    skills: Array.isArray(p.skills)
      ? p.skills.map((s, idx) => {
          if (!s) return null;
          if (typeof s === 'string') {
            return {
              id: generateStableId('skill', `${id}_${idx}_${s}`),
              name: s
            };
          }
          return {
            id: s.id || generateStableId('skill', `${id}_${idx}_${s.name || ''}`),
            name: s.name || ''
          };
        }).filter(Boolean)
      : []
  };
}

/**
 * Creates a validated project entry.
 * 
 * @param {Object} [props={}]
 * @returns {Object} CanonicalProject
 */
export function createProjectEntry(props = {}) {
  const p = props && typeof props === 'object' ? props : {};
  const seed = `${p.name || ''}`;
  const id = p.id || generateStableId('proj', seed || undefined);

  return {
    id,
    name: p.name || '',
    description: p.description || '',
    technologies: Array.isArray(p.technologies) ? [...p.technologies] : [],
    links: Array.isArray(p.links) ? [...p.links] : [],
    bullets: Array.isArray(p.bullets)
      ? p.bullets.map((b, idx) => {
          if (!b) return null;
          if (typeof b === 'string') {
            return {
              id: generateStableId('bullet', `${id}_${idx}_${b}`),
              text: b
            };
          }
          return {
            id: b.id || generateStableId('bullet', `${id}_${idx}_${b.text || ''}`),
            text: b.text || ''
          };
        }).filter(Boolean)
      : []
  };
}

/**
 * Runtime schema validator for CanonicalResume.
 * Validates entity completeness, array types, and required identifiers.
 * 
 * @param {unknown} candidate - The object to validate
 * @returns {{ isValid: boolean, errors: Array<{ path: string, message: string }>, data: Object | null }}
 */
export function validateCanonicalResume(candidate) {
  const errors = [];

  if (!candidate || typeof candidate !== 'object') {
    return {
      isValid: false,
      errors: [{ path: 'root', message: 'Candidate resume must be a non-null object' }],
      data: null
    };
  }

  // Root string checks
  if (typeof candidate.id !== 'string' || !candidate.id.trim()) {
    errors.push({ path: 'id', message: 'Root ID must be a non-empty string' });
  }

  if (typeof candidate.version !== 'string') {
    errors.push({ path: 'version', message: 'Schema version must be a string' });
  }

  // Basics check
  if (!candidate.basics || typeof candidate.basics !== 'object') {
    errors.push({ path: 'basics', message: 'basics must be an object' });
  } else {
    if (typeof candidate.basics.name !== 'string') {
      errors.push({ path: 'basics.name', message: 'basics.name must be a string' });
    }
    if (typeof candidate.basics.email !== 'string') {
      errors.push({ path: 'basics.email', message: 'basics.email must be a string' });
    }
    if (typeof candidate.basics.phone !== 'string') {
      errors.push({ path: 'basics.phone', message: 'basics.phone must be a string' });
    }
    if (!candidate.basics.location || typeof candidate.basics.location !== 'object') {
      errors.push({ path: 'basics.location', message: 'basics.location must be an object' });
    }
    if (!Array.isArray(candidate.basics.otherLinks)) {
      errors.push({ path: 'basics.otherLinks', message: 'basics.otherLinks must be an array' });
    }
  }

  // Summary check
  if (!candidate.summary || typeof candidate.summary !== 'object') {
    errors.push({ path: 'summary', message: 'summary must be an object' });
  } else {
    if (typeof candidate.summary.id !== 'string') {
      errors.push({ path: 'summary.id', message: 'summary.id must be a string' });
    }
    if (typeof candidate.summary.text !== 'string') {
      errors.push({ path: 'summary.text', message: 'summary.text must be a string' });
    }
  }

  // Array checks
  const arrayFields = ['experience', 'education', 'skills', 'projects', 'certifications', 'achievements', 'customSections'];
  for (const field of arrayFields) {
    if (!Array.isArray(candidate[field])) {
      errors.push({ path: field, message: `${field} must be an array` });
    }
  }

  // Experience detailed validation
  if (Array.isArray(candidate.experience)) {
    candidate.experience.forEach((exp, idx) => {
      if (!exp || typeof exp !== 'object') {
        errors.push({ path: `experience[${idx}]`, message: 'Experience entry must be an object' });
        return;
      }
      if (typeof exp.id !== 'string' || !exp.id.trim()) {
        errors.push({ path: `experience[${idx}].id`, message: 'Experience ID must be a non-empty string' });
      }
      if (!Array.isArray(exp.bullets)) {
        errors.push({ path: `experience[${idx}].bullets`, message: 'Experience bullets must be an array' });
      } else {
        exp.bullets.forEach((b, bIdx) => {
          if (!b || typeof b !== 'object' || typeof b.id !== 'string' || typeof b.text !== 'string') {
            errors.push({
              path: `experience[${idx}].bullets[${bIdx}]`,
              message: 'Experience bullet must be an object with id (string) and text (string)'
            });
          }
        });
      }
    });
  }

  // Education detailed validation
  if (Array.isArray(candidate.education)) {
    candidate.education.forEach((edu, idx) => {
      if (!edu || typeof edu !== 'object') {
        errors.push({ path: `education[${idx}]`, message: 'Education entry must be an object' });
        return;
      }
      if (typeof edu.id !== 'string' || !edu.id.trim()) {
        errors.push({ path: `education[${idx}].id`, message: 'Education ID must be a non-empty string' });
      }
    });
  }

  // Skills detailed validation
  if (Array.isArray(candidate.skills)) {
    candidate.skills.forEach((sc, idx) => {
      if (!sc || typeof sc !== 'object') {
        errors.push({ path: `skills[${idx}]`, message: 'Skill category entry must be an object' });
        return;
      }
      if (!Array.isArray(sc.skills)) {
        errors.push({ path: `skills[${idx}].skills`, message: 'skills category skills must be an array' });
      }
    });
  }

  // Metadata check
  if (!candidate.metadata || typeof candidate.metadata !== 'object') {
    errors.push({ path: 'metadata', message: 'metadata must be an object' });
  }

  const isValid = errors.length === 0;

  return {
    isValid,
    errors,
    data: isValid ? candidate : null
  };
}

/**
 * Sanitizes and normalizes an arbitrary or partial resume object into a 100% valid CanonicalResume.
 * Fills in missing fields with sensible defaults and assigns stable IDs where missing.
 * 
 * @param {unknown} input - Raw or partial resume object
 * @returns {Object} Guaranteed valid CanonicalResume
 */
export function normalizeCanonicalResume(input) {
  if (!input || typeof input !== 'object') {
    return createEmptyCanonicalResume();
  }

  const raw = input;
  const name = raw.basics?.name || raw.name || '';
  const email = raw.basics?.email || raw.email || '';
  const phone = raw.basics?.phone || raw.phone || '';

  const locationRaw = typeof raw.basics?.location === 'string'
    ? raw.basics.location
    : raw.basics?.location?.raw || raw.location || '';

  const experience = Array.isArray(raw.experience)
    ? raw.experience.filter(e => e && typeof e === 'object').map(createExperienceEntry)
    : [];

  const education = Array.isArray(raw.education)
    ? raw.education.filter(e => e && typeof e === 'object').map(createEducationEntry)
    : [];

  const skills = Array.isArray(raw.skills)
    ? raw.skills.filter(s => s && typeof s === 'object').map(createSkillCategory)
    : [];

  const projects = Array.isArray(raw.projects)
    ? raw.projects.filter(p => p && typeof p === 'object').map(createProjectEntry)
    : [];

  const certifications = Array.isArray(raw.certifications)
    ? raw.certifications.filter(Boolean).map((c, idx) => {
        const obj = typeof c === 'object' ? c : { name: String(c) };
        return {
          id: obj.id || generateStableId('cert', `${obj.name || ''}_${idx}`),
          name: obj.name || '',
          issuer: obj.issuer || '',
          date: obj.date || '',
          url: obj.url || ''
        };
      })
    : [];

  const achievements = Array.isArray(raw.achievements)
    ? raw.achievements.filter(Boolean).map((a, idx) => ({
        id: (typeof a === 'object' && a?.id) || generateStableId('ach', `${typeof a === 'string' ? a : a?.text || ''}_${idx}`),
        text: typeof a === 'string' ? a : (a?.text || '')
      }))
    : [];

  const customSections = Array.isArray(raw.customSections)
    ? raw.customSections.filter(cs => cs && typeof cs === 'object').map((cs, idx) => ({
        id: cs.id || generateStableId('sec', `${cs.title || ''}_${idx}`),
        title: cs.title || 'ADDITIONAL',
        type: cs.type === 'paragraphs' ? 'paragraphs' : 'bullets',
        items: Array.isArray(cs.items)
          ? cs.items.filter(Boolean).map((it, itIdx) => ({
              id: (typeof it === 'object' && it?.id) || generateStableId('item', `${cs.title || ''}_${itIdx}_${typeof it === 'string' ? it : it?.text || ''}`),
              text: typeof it === 'string' ? it : (it?.text || '')
            }))
          : []
      }))
    : [];

  return createEmptyCanonicalResume({
    id: raw.id,
    version: raw.version || SCHEMA_VERSION,
    basics: {
      name,
      email,
      phone,
      location: {
        city: raw.basics?.location?.city || '',
        state: raw.basics?.location?.state || '',
        country: raw.basics?.location?.country || '',
        raw: locationRaw
      },
      website: raw.basics?.website || '',
      linkedin: raw.basics?.linkedin || '',
      github: raw.basics?.github || '',
      otherLinks: Array.isArray(raw.basics?.otherLinks) ? raw.basics.otherLinks : []
    },
    summary: {
      id: raw.summary?.id,
      text: typeof raw.summary === 'string' ? raw.summary : raw.summary?.text || ''
    },
    experience,
    education,
    skills,
    projects,
    certifications,
    achievements,
    customSections,
    metadata: {
      parsedAt: raw.metadata?.parsedAt || new Date().toISOString(),
      sourceFileName: raw.metadata?.sourceFileName || '',
      rawCharCount: raw.metadata?.rawCharCount || 0,
      rawWordCount: raw.metadata?.rawWordCount || 0
    }
  });
}
