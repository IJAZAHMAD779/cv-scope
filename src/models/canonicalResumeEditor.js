/**
 * Canonical Resume Editor
 * 
 * Provides safe, immutable editing operations for CanonicalResume documents.
 * 
 * CORE ARCHITECTURAL INVARIANTS:
 * 1. Immutability: Every operation returns a fresh CanonicalResume reference.
 *    The input resume is never mutated in place. Unmodified branches are preserved by reference.
 * 2. Stable IDs: Normal edits to existing entities NEVER recalculate, regenerate,
 *    or modify their stable IDs.
 *    - `experience.id` persists across role, company, location, and date edits.
 *    - `bullet.id` persists across bullet text edits and reorderings.
 *    - `education.id`, `project.id`, `skill.id`, `cert.id`, etc. persist across field edits.
 * 3. AI Target Boundary:
 *    Future AI suggestions (Batch 7+) will target entities using structured selectors:
 *    ```js
 *    // Example AI Suggestion Target Shape:
 *    {
 *      target: {
 *        type: 'bullet', // 'bullet' | 'summary' | 'role' | 'skill' | 'project'
 *        experienceId: 'exp_123',
 *        bulletId: 'bullet_456'
 *      },
 *      originalText: '...',
 *      improvedText: '...'
 *    }
 *    ```
 */

import {
  updateBulletEntry,
  addBulletEntry,
  removeBulletEntry,
  reorderBulletEntries,
  createExperienceEntry,
  createEducationEntry,
  createSkillCategory,
  createProjectEntry,
  generateStableId
} from './canonicalResume.js';

// =============================================================================
// 1. BASICS & SUMMARY MUTATIONS
// =============================================================================

/**
 * Immutably updates the basics / contact section of a CanonicalResume.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {Object} changes - Partial fields to update on basics
 * @returns {Object} Updated CanonicalResume
 */
export function updateBasics(resume, changes = {}) {
  if (!resume || typeof resume !== 'object') return resume;

  const currentBasics = resume.basics || {};
  const currentLocation = currentBasics.location || {};
  const changesLocation = changes.location || {};

  const nextLocation = typeof changes.location === 'string'
    ? { ...currentLocation, raw: changes.location }
    : {
        ...currentLocation,
        ...changesLocation
      };

  return {
    ...resume,
    basics: {
      ...currentBasics,
      ...changes,
      location: nextLocation,
      otherLinks: Array.isArray(changes.otherLinks)
        ? [...changes.otherLinks]
        : (currentBasics.otherLinks ? [...currentBasics.otherLinks] : [])
    }
  };
}

/**
 * Immutably updates the summary section of a CanonicalResume.
 * Strictly preserves the existing summary.id.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {string|Object} textOrObj - New summary text string or object with text
 * @returns {Object} Updated CanonicalResume
 */
export function updateSummary(resume, textOrObj) {
  if (!resume || typeof resume !== 'object') return resume;

  const currentSummary = resume.summary || {};
  const newText = typeof textOrObj === 'string' ? textOrObj : (textOrObj?.text || '');
  const summaryId = currentSummary.id || generateStableId('sum', newText || 'summary');

  return {
    ...resume,
    summary: {
      id: summaryId,
      text: newText
    }
  };
}

// =============================================================================
// 2. EXPERIENCE MUTATIONS
// =============================================================================

/**
 * Immutably adds a new experience entry.
 * Generates a stable ID if the entry does not provide one.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {Object} [entryProps={}] - Experience entry properties
 * @returns {Object} Updated CanonicalResume
 */
export function addExperience(resume, entryProps = {}) {
  if (!resume || typeof resume !== 'object') return resume;

  const newEntry = createExperienceEntry(entryProps);
  const currentList = Array.isArray(resume.experience) ? resume.experience : [];

  return {
    ...resume,
    experience: [...currentList, newEntry]
  };
}

/**
 * Immutably updates an existing experience entry.
 * Strictly preserves the existing experience.id and any unmodified bullets.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {string} experienceId - ID of the experience to update
 * @param {Object} changes - Changes to apply (e.g. company, role, dates, location)
 * @returns {Object} Updated CanonicalResume
 */
export function updateExperience(resume, experienceId, changes = {}) {
  if (!resume || typeof resume !== 'object' || !experienceId) return resume;

  const currentList = Array.isArray(resume.experience) ? resume.experience : [];
  const updatedList = currentList.map((exp) => {
    if (exp.id !== experienceId) return exp;

    // Retain existing bullets unless changes explicitly provides a replacement array
    const bullets = Array.isArray(changes.bullets) ? changes.bullets : exp.bullets;

    return {
      ...exp,
      ...changes,
      id: exp.id, // Guarantee ID is never overwritten
      bullets
    };
  });

  return {
    ...resume,
    experience: updatedList
  };
}

/**
 * Immutably removes an experience entry by ID.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {string} experienceId - ID of the experience to remove
 * @returns {Object} Updated CanonicalResume
 */
export function removeExperience(resume, experienceId) {
  if (!resume || typeof resume !== 'object' || !experienceId) return resume;

  const currentList = Array.isArray(resume.experience) ? resume.experience : [];
  return {
    ...resume,
    experience: currentList.filter((exp) => exp.id !== experienceId)
  };
}

/**
 * Immutably reorders experience entries within the experience collection.
 * Strictly preserves each entry's identity and nested bullets.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {number} fromIndex - Origin index
 * @param {number} toIndex - Target index
 * @returns {Object} Updated CanonicalResume
 */
export function reorderExperience(resume, fromIndex, toIndex) {
  if (!resume || typeof resume !== 'object') return resume;
  const list = Array.isArray(resume.experience) ? [...resume.experience] : [];

  if (fromIndex < 0 || toIndex < 0 || fromIndex >= list.length || toIndex >= list.length) {
    return resume;
  }

  const [moved] = list.splice(fromIndex, 1);
  list.splice(toIndex, 0, moved);

  return {
    ...resume,
    experience: list
  };
}

// =============================================================================
// 3. EXPERIENCE BULLET MUTATIONS (Stable ID Enforcement)
// =============================================================================

/**
 * Immutably adds a bullet to an experience entry.
 * Generates a stable unique ID for the new bullet while leaving all existing bullets untouched.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {string} experienceId - Parent experience ID
 * @param {string} text - Bullet text
 * @param {string} [id] - Optional custom ID
 * @returns {Object} Updated CanonicalResume
 */
export function addExperienceBullet(resume, experienceId, text, id = '') {
  if (!resume || typeof resume !== 'object' || !experienceId) return resume;

  const currentList = Array.isArray(resume.experience) ? resume.experience : [];
  const updatedList = currentList.map((exp) => {
    if (exp.id !== experienceId) return exp;
    return {
      ...exp,
      bullets: addBulletEntry(exp.bullets, text, id)
    };
  });

  return {
    ...resume,
    experience: updatedList
  };
}

/**
 * Immutably updates the text of a specific bullet inside an experience entry.
 * STRICTLY PRESERVES the bullet's existing ID.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {string} experienceId - Parent experience ID
 * @param {string} bulletId - Target bullet ID
 * @param {string} newText - Updated bullet text
 * @returns {Object} Updated CanonicalResume
 */
export function updateExperienceBullet(resume, experienceId, bulletId, newText) {
  if (!resume || typeof resume !== 'object' || !experienceId || !bulletId) return resume;

  const currentList = Array.isArray(resume.experience) ? resume.experience : [];
  const updatedList = currentList.map((exp) => {
    if (exp.id !== experienceId) return exp;

    const currentBullets = Array.isArray(exp.bullets) ? exp.bullets : [];
    const updatedBullets = currentBullets.map((b) => {
      if (b.id !== bulletId) return b;
      return updateBulletEntry(b, newText);
    });

    return {
      ...exp,
      bullets: updatedBullets
    };
  });

  return {
    ...resume,
    experience: updatedList
  };
}

/**
 * Immutably removes a bullet from an experience entry by ID.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {string} experienceId - Parent experience ID
 * @param {string} bulletId - Target bullet ID to remove
 * @returns {Object} Updated CanonicalResume
 */
export function removeExperienceBullet(resume, experienceId, bulletId) {
  if (!resume || typeof resume !== 'object' || !experienceId || !bulletId) return resume;

  const currentList = Array.isArray(resume.experience) ? resume.experience : [];
  const updatedList = currentList.map((exp) => {
    if (exp.id !== experienceId) return exp;
    return {
      ...exp,
      bullets: removeBulletEntry(exp.bullets, bulletId)
    };
  });

  return {
    ...resume,
    experience: updatedList
  };
}

/**
 * Immutably reorders bullets within an experience entry.
 * Strictly preserves each bullet's unique ID.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {string} experienceId - Parent experience ID
 * @param {number} fromIndex - Origin bullet index
 * @param {number} toIndex - Target bullet index
 * @returns {Object} Updated CanonicalResume
 */
export function reorderExperienceBullets(resume, experienceId, fromIndex, toIndex) {
  if (!resume || typeof resume !== 'object' || !experienceId) return resume;

  const currentList = Array.isArray(resume.experience) ? resume.experience : [];
  const updatedList = currentList.map((exp) => {
    if (exp.id !== experienceId) return exp;
    return {
      ...exp,
      bullets: reorderBulletEntries(exp.bullets, fromIndex, toIndex)
    };
  });

  return {
    ...resume,
    experience: updatedList
  };
}

// =============================================================================
// 4. EDUCATION MUTATIONS
// =============================================================================

/**
 * Immutably adds an education entry.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {Object} [entryProps={}] - Education properties
 * @returns {Object} Updated CanonicalResume
 */
export function addEducation(resume, entryProps = {}) {
  if (!resume || typeof resume !== 'object') return resume;

  const newEntry = createEducationEntry(entryProps);
  const currentList = Array.isArray(resume.education) ? resume.education : [];

  return {
    ...resume,
    education: [...currentList, newEntry]
  };
}

/**
 * Immutably updates an existing education entry.
 * Strictly preserves the existing education.id.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {string} educationId - Target education ID
 * @param {Object} changes - Properties to update
 * @returns {Object} Updated CanonicalResume
 */
export function updateEducation(resume, educationId, changes = {}) {
  if (!resume || typeof resume !== 'object' || !educationId) return resume;

  const currentList = Array.isArray(resume.education) ? resume.education : [];
  const updatedList = currentList.map((edu) => {
    if (edu.id !== educationId) return edu;
    return {
      ...edu,
      ...changes,
      id: edu.id // Strict ID preservation
    };
  });

  return {
    ...resume,
    education: updatedList
  };
}

/**
 * Immutably removes an education entry by ID.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {string} educationId - Target education ID
 * @returns {Object} Updated CanonicalResume
 */
export function removeEducation(resume, educationId) {
  if (!resume || typeof resume !== 'object' || !educationId) return resume;

  const currentList = Array.isArray(resume.education) ? resume.education : [];
  return {
    ...resume,
    education: currentList.filter((edu) => edu.id !== educationId)
  };
}

/**
 * Immutably reorders education entries.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {number} fromIndex - Origin index
 * @param {number} toIndex - Target index
 * @returns {Object} Updated CanonicalResume
 */
export function reorderEducation(resume, fromIndex, toIndex) {
  if (!resume || typeof resume !== 'object') return resume;
  const list = Array.isArray(resume.education) ? [...resume.education] : [];

  if (fromIndex < 0 || toIndex < 0 || fromIndex >= list.length || toIndex >= list.length) {
    return resume;
  }

  const [moved] = list.splice(fromIndex, 1);
  list.splice(toIndex, 0, moved);

  return {
    ...resume,
    education: list
  };
}

// =============================================================================
// 5. SKILLS MUTATIONS
// =============================================================================

/**
 * Immutably adds a skill category.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {Object} [categoryProps={}] - Category entry properties
 * @returns {Object} Updated CanonicalResume
 */
export function addSkillCategory(resume, categoryProps = {}) {
  if (!resume || typeof resume !== 'object') return resume;

  const newCat = createSkillCategory(categoryProps);
  const currentList = Array.isArray(resume.skills) ? resume.skills : [];

  return {
    ...resume,
    skills: [...currentList, newCat]
  };
}

/**
 * Immutably updates a skill category (e.g. rename category).
 * Preserves category.id and existing skill items.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {string} categoryId - Category ID
 * @param {Object} changes - Changes to apply (e.g. { category: 'Cloud & DevOps' })
 * @returns {Object} Updated CanonicalResume
 */
export function updateSkillCategory(resume, categoryId, changes = {}) {
  if (!resume || typeof resume !== 'object' || !categoryId) return resume;

  const currentList = Array.isArray(resume.skills) ? resume.skills : [];
  const updatedList = currentList.map((cat) => {
    if (cat.id !== categoryId) return cat;
    return {
      ...cat,
      ...changes,
      id: cat.id
    };
  });

  return {
    ...resume,
    skills: updatedList
  };
}

/**
 * Immutably removes a skill category by ID.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {string} categoryId - Category ID
 * @returns {Object} Updated CanonicalResume
 */
export function removeSkillCategory(resume, categoryId) {
  if (!resume || typeof resume !== 'object' || !categoryId) return resume;

  const currentList = Array.isArray(resume.skills) ? resume.skills : [];
  return {
    ...resume,
    skills: currentList.filter((cat) => cat.id !== categoryId)
  };
}

/**
 * Immutably adds a skill item to a category.
 * Generates a stable unique ID for the new skill.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {string} categoryId - Target category ID
 * @param {string} skillName - Name of the skill to add
 * @returns {Object} Updated CanonicalResume
 */
export function addSkillToCategory(resume, categoryId, skillName) {
  if (!resume || typeof resume !== 'object' || !categoryId || !skillName) return resume;

  const cleanName = skillName.trim();
  if (!cleanName) return resume;

  const currentList = Array.isArray(resume.skills) ? resume.skills : [];
  const updatedList = currentList.map((cat) => {
    if (cat.id !== categoryId) return cat;

    const currentSkills = Array.isArray(cat.skills) ? cat.skills : [];
    const newSkill = {
      id: generateStableId('skill', `${cat.id}_${cleanName}`),
      name: cleanName
    };

    return {
      ...cat,
      skills: [...currentSkills, newSkill]
    };
  });

  return {
    ...resume,
    skills: updatedList
  };
}

/**
 * Immutably removes a skill item from a category by skill ID or skill name.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {string} categoryId - Target category ID
 * @param {string} skillIdOrName - ID or exact name of the skill to remove
 * @returns {Object} Updated CanonicalResume
 */
export function removeSkillFromCategory(resume, categoryId, skillIdOrName) {
  if (!resume || typeof resume !== 'object' || !categoryId || !skillIdOrName) return resume;

  const currentList = Array.isArray(resume.skills) ? resume.skills : [];
  const updatedList = currentList.map((cat) => {
    if (cat.id !== categoryId) return cat;

    const currentSkills = Array.isArray(cat.skills) ? cat.skills : [];
    const filtered = currentSkills.filter((s) => {
      if (typeof s === 'string') return s.toLowerCase() !== skillIdOrName.toLowerCase();
      return s.id !== skillIdOrName && s.name?.toLowerCase() !== skillIdOrName.toLowerCase();
    });

    return {
      ...cat,
      skills: filtered
    };
  });

  return {
    ...resume,
    skills: updatedList
  };
}

// =============================================================================
// 6. PROJECTS MUTATIONS
// =============================================================================

/**
 * Immutably adds a project entry.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {Object} [entryProps={}] - Project properties
 * @returns {Object} Updated CanonicalResume
 */
export function addProject(resume, entryProps = {}) {
  if (!resume || typeof resume !== 'object') return resume;

  const newEntry = createProjectEntry(entryProps);
  const currentList = Array.isArray(resume.projects) ? resume.projects : [];

  return {
    ...resume,
    projects: [...currentList, newEntry]
  };
}

/**
 * Immutably updates a project entry. Strictly preserves project.id.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {string} projectId - Target project ID
 * @param {Object} changes - Changes to apply
 * @returns {Object} Updated CanonicalResume
 */
export function updateProject(resume, projectId, changes = {}) {
  if (!resume || typeof resume !== 'object' || !projectId) return resume;

  const currentList = Array.isArray(resume.projects) ? resume.projects : [];
  const updatedList = currentList.map((proj) => {
    if (proj.id !== projectId) return proj;

    const bullets = Array.isArray(changes.bullets) ? changes.bullets : proj.bullets;
    const technologies = Array.isArray(changes.technologies) ? changes.technologies : proj.technologies;
    const links = Array.isArray(changes.links) ? changes.links : proj.links;

    return {
      ...proj,
      ...changes,
      id: proj.id, // Strictly preserved
      bullets,
      technologies,
      links
    };
  });

  return {
    ...resume,
    projects: updatedList
  };
}

/**
 * Immutably removes a project entry by ID.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {string} projectId - Target project ID
 * @returns {Object} Updated CanonicalResume
 */
export function removeProject(resume, projectId) {
  if (!resume || typeof resume !== 'object' || !projectId) return resume;

  const currentList = Array.isArray(resume.projects) ? resume.projects : [];
  return {
    ...resume,
    projects: currentList.filter((proj) => proj.id !== projectId)
  };
}

/**
 * Immutably reorders projects.
 * 
 * @param {Object} resume - Source CanonicalResume
 * @param {number} fromIndex - Origin index
 * @param {number} toIndex - Target index
 * @returns {Object} Updated CanonicalResume
 */
export function reorderProjects(resume, fromIndex, toIndex) {
  if (!resume || typeof resume !== 'object') return resume;
  const list = Array.isArray(resume.projects) ? [...resume.projects] : [];

  if (fromIndex < 0 || toIndex < 0 || fromIndex >= list.length || toIndex >= list.length) {
    return resume;
  }

  const [moved] = list.splice(fromIndex, 1);
  list.splice(toIndex, 0, moved);

  return {
    ...resume,
    projects: list
  };
}

/**
 * Immutably adds a bullet to a project entry.
 */
export function addProjectBullet(resume, projectId, text, id = '') {
  if (!resume || typeof resume !== 'object' || !projectId) return resume;

  const currentList = Array.isArray(resume.projects) ? resume.projects : [];
  const updatedList = currentList.map((proj) => {
    if (proj.id !== projectId) return proj;
    return {
      ...proj,
      bullets: addBulletEntry(proj.bullets, text, id)
    };
  });

  return {
    ...resume,
    projects: updatedList
  };
}

/**
 * Immutably updates a bullet inside a project entry. Strictly preserves bullet.id.
 */
export function updateProjectBullet(resume, projectId, bulletId, newText) {
  if (!resume || typeof resume !== 'object' || !projectId || !bulletId) return resume;

  const currentList = Array.isArray(resume.projects) ? resume.projects : [];
  const updatedList = currentList.map((proj) => {
    if (proj.id !== projectId) return proj;

    const currentBullets = Array.isArray(proj.bullets) ? proj.bullets : [];
    const updatedBullets = currentBullets.map((b) => {
      if (b.id !== bulletId) return b;
      return updateBulletEntry(b, newText);
    });

    return {
      ...proj,
      bullets: updatedBullets
    };
  });

  return {
    ...resume,
    projects: updatedList
  };
}

/**
 * Immutably removes a bullet from a project entry.
 */
export function removeProjectBullet(resume, projectId, bulletId) {
  if (!resume || typeof resume !== 'object' || !projectId || !bulletId) return resume;

  const currentList = Array.isArray(resume.projects) ? resume.projects : [];
  const updatedList = currentList.map((proj) => {
    if (proj.id !== projectId) return proj;
    return {
      ...proj,
      bullets: removeBulletEntry(proj.bullets, bulletId)
    };
  });

  return {
    ...resume,
    projects: updatedList
  };
}

// =============================================================================
// 7. CERTIFICATIONS & ACHIEVEMENTS MUTATIONS
// =============================================================================

/**
 * Immutably adds a certification entry.
 */
export function addCertification(resume, certProps = {}) {
  if (!resume || typeof resume !== 'object') return resume;

  const currentList = Array.isArray(resume.certifications) ? resume.certifications : [];
  const id = certProps.id || generateStableId('cert', `${certProps.name || ''}_${currentList.length}`);
  const newEntry = {
    id,
    name: certProps.name || '',
    issuer: certProps.issuer || '',
    date: certProps.date || '',
    url: certProps.url || ''
  };

  return {
    ...resume,
    certifications: [...currentList, newEntry]
  };
}

/**
 * Immutably updates a certification entry. Strictly preserves cert.id.
 */
export function updateCertification(resume, certId, changes = {}) {
  if (!resume || typeof resume !== 'object' || !certId) return resume;

  const currentList = Array.isArray(resume.certifications) ? resume.certifications : [];
  const updatedList = currentList.map((cert) => {
    if (cert.id !== certId) return cert;
    return {
      ...cert,
      ...changes,
      id: cert.id
    };
  });

  return {
    ...resume,
    certifications: updatedList
  };
}

/**
 * Immutably removes a certification entry.
 */
export function removeCertification(resume, certId) {
  if (!resume || typeof resume !== 'object' || !certId) return resume;

  const currentList = Array.isArray(resume.certifications) ? resume.certifications : [];
  return {
    ...resume,
    certifications: currentList.filter((cert) => cert.id !== certId)
  };
}

/**
 * Immutably reorders certification entries.
 */
export function reorderCertifications(resume, fromIndex, toIndex) {
  if (!resume || typeof resume !== 'object') return resume;
  const list = Array.isArray(resume.certifications) ? [...resume.certifications] : [];

  if (fromIndex < 0 || toIndex < 0 || fromIndex >= list.length || toIndex >= list.length) {
    return resume;
  }

  const [moved] = list.splice(fromIndex, 1);
  list.splice(toIndex, 0, moved);

  return {
    ...resume,
    certifications: list
  };
}

/**
 * Immutably adds an achievement entry.
 */
export function addAchievement(resume, achievementProps = {}) {
  if (!resume || typeof resume !== 'object') return resume;

  const text = typeof achievementProps === 'string' ? achievementProps : (achievementProps.text || '');
  const currentList = Array.isArray(resume.achievements) ? resume.achievements : [];
  const id = achievementProps.id || generateStableId('ach', `${text}_${currentList.length}`);

  const newEntry = {
    id,
    text
  };

  return {
    ...resume,
    achievements: [...currentList, newEntry]
  };
}

/**
 * Immutably updates an achievement entry. Strictly preserves achievement.id.
 */
export function updateAchievement(resume, achievementId, changes = {}) {
  if (!resume || typeof resume !== 'object' || !achievementId) return resume;

  const newText = typeof changes === 'string' ? changes : changes.text;
  const currentList = Array.isArray(resume.achievements) ? resume.achievements : [];
  const updatedList = currentList.map((ach) => {
    if (ach.id !== achievementId) return ach;
    return {
      ...ach,
      text: newText !== undefined ? newText : ach.text,
      id: ach.id
    };
  });

  return {
    ...resume,
    achievements: updatedList
  };
}

/**
 * Immutably removes an achievement entry.
 */
export function removeAchievement(resume, achievementId) {
  if (!resume || typeof resume !== 'object' || !achievementId) return resume;

  const currentList = Array.isArray(resume.achievements) ? resume.achievements : [];
  return {
    ...resume,
    achievements: currentList.filter((ach) => ach.id !== achievementId)
  };
}

/**
 * Immutably reorders achievements.
 */
export function reorderAchievements(resume, fromIndex, toIndex) {
  if (!resume || typeof resume !== 'object') return resume;
  const list = Array.isArray(resume.achievements) ? [...resume.achievements] : [];

  if (fromIndex < 0 || toIndex < 0 || fromIndex >= list.length || toIndex >= list.length) {
    return resume;
  }

  const [moved] = list.splice(fromIndex, 1);
  list.splice(toIndex, 0, moved);

  return {
    ...resume,
    achievements: list
  };
}

// =============================================================================
// 8. CUSTOM SECTIONS MUTATIONS
// =============================================================================

/**
 * Immutably adds a custom section.
 */
export function addCustomSection(resume, sectionProps = {}) {
  if (!resume || typeof resume !== 'object') return resume;

  const currentList = Array.isArray(resume.customSections) ? resume.customSections : [];
  const id = sectionProps.id || generateStableId('sec', `${sectionProps.title || 'custom'}_${currentList.length}`);

  const newSection = {
    id,
    title: sectionProps.title || 'ADDITIONAL',
    type: sectionProps.type === 'paragraphs' ? 'paragraphs' : 'bullets',
    items: Array.isArray(sectionProps.items)
      ? sectionProps.items.map((it, idx) => ({
          id: it.id || generateStableId('item', `${id}_${idx}_${typeof it === 'string' ? it : it.text || ''}`),
          text: typeof it === 'string' ? it : (it.text || '')
        }))
      : []
  };

  return {
    ...resume,
    customSections: [...currentList, newSection]
  };
}

/**
 * Immutably updates a custom section heading or type. Strictly preserves section.id and items.
 */
export function updateCustomSection(resume, sectionId, changes = {}) {
  if (!resume || typeof resume !== 'object' || !sectionId) return resume;

  const currentList = Array.isArray(resume.customSections) ? resume.customSections : [];
  const updatedList = currentList.map((sec) => {
    if (sec.id !== sectionId) return sec;
    return {
      ...sec,
      ...changes,
      id: sec.id,
      items: Array.isArray(changes.items) ? changes.items : sec.items
    };
  });

  return {
    ...resume,
    customSections: updatedList
  };
}

/**
 * Immutably removes a custom section.
 */
export function removeCustomSection(resume, sectionId) {
  if (!resume || typeof resume !== 'object' || !sectionId) return resume;

  const currentList = Array.isArray(resume.customSections) ? resume.customSections : [];
  return {
    ...resume,
    customSections: currentList.filter((sec) => sec.id !== sectionId)
  };
}

/**
 * Immutably adds an item to a custom section.
 */
export function addCustomSectionItem(resume, sectionId, text, id = '') {
  if (!resume || typeof resume !== 'object' || !sectionId) return resume;

  const currentList = Array.isArray(resume.customSections) ? resume.customSections : [];
  const updatedList = currentList.map((sec) => {
    if (sec.id !== sectionId) return sec;

    const currentItems = Array.isArray(sec.items) ? sec.items : [];
    const itemId = id || generateStableId('item', `${sec.id}_${text}_${currentItems.length}`);
    const newItem = { id: itemId, text: (text || '').trim() };

    return {
      ...sec,
      items: [...currentItems, newItem]
    };
  });

  return {
    ...resume,
    customSections: updatedList
  };
}

/**
 * Immutably updates an item inside a custom section. Strictly preserves item.id.
 */
export function updateCustomSectionItem(resume, sectionId, itemId, newText) {
  if (!resume || typeof resume !== 'object' || !sectionId || !itemId) return resume;

  const currentList = Array.isArray(resume.customSections) ? resume.customSections : [];
  const updatedList = currentList.map((sec) => {
    if (sec.id !== sectionId) return sec;

    const currentItems = Array.isArray(sec.items) ? sec.items : [];
    const updatedItems = currentItems.map((it) => {
      if (it.id !== itemId) return it;
      return {
        ...it,
        text: (newText || '').trim(),
        id: it.id
      };
    });

    return {
      ...sec,
      items: updatedItems
    };
  });

  return {
    ...resume,
    customSections: updatedList
  };
}

/**
 * Immutably removes an item from a custom section.
 */
export function removeCustomSectionItem(resume, sectionId, itemId) {
  if (!resume || typeof resume !== 'object' || !sectionId || !itemId) return resume;

  const currentList = Array.isArray(resume.customSections) ? resume.customSections : [];
  const updatedList = currentList.map((sec) => {
    if (sec.id !== sectionId) return sec;

    const currentItems = Array.isArray(sec.items) ? sec.items : [];
    return {
      ...sec,
      items: currentItems.filter((it) => it.id !== itemId)
    };
  });

  return {
    ...resume,
    customSections: updatedList
  };
}
