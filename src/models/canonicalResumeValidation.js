/**
 * Canonical Resume Validation Module
 * 
 * Provides deterministic structural and content validation for CanonicalResume objects.
 * 
 * DESIGN PRINCIPLES:
 * 1. Safe & Non-throwing: Never throws exceptions for ordinary user edits or partial drafts.
 * 2. Two-Tiered Results:
 *    - Errors: Structural corruption that breaks renderers or models (e.g. non-object root,
 *      missing required collections, non-array fields, duplicate IDs, malformed bullet entities).
 *    - Warnings: Content completeness advisories that permit continuous editing (e.g. missing candidate name,
 *      missing contact email, experience without bullets, empty sections).
 * 3. Structured Output: Always returns `{ valid: boolean, errors: [...], warnings: [...] }`.
 */

/**
 * Validates a CanonicalResume document.
 * 
 * @param {unknown} resume - Candidate object to validate
 * @returns {{ valid: boolean, errors: Array<{ path: string, message: string }>, warnings: Array<{ path: string, message: string }> }}
 */
export function validateCanonicalResume(resume) {
  const errors = [];
  const warnings = [];

  // 1. Root Type & Document Boundary
  if (!resume || typeof resume !== 'object') {
    return {
      valid: false,
      errors: [{ path: 'root', message: 'Candidate resume must be a non-null object' }],
      warnings: []
    };
  }

  // Root ID & Version
  if (typeof resume.id !== 'string' || !resume.id.trim()) {
    errors.push({ path: 'id', message: 'Root ID must be a non-empty string' });
  }
  if (typeof resume.version !== 'string' || !resume.version.trim()) {
    errors.push({ path: 'version', message: 'Schema version must be a non-empty string' });
  }

  // Track all entity IDs to detect duplicates
  const seenIds = new Map(); // id -> path
  const checkDuplicateId = (id, path) => {
    if (!id || typeof id !== 'string') return;
    if (seenIds.has(id)) {
      errors.push({
        path,
        message: `Duplicate entity ID detected: "${id}" (first seen at ${seenIds.get(id)})`
      });
    } else {
      seenIds.set(id, path);
    }
  };

  if (resume.id) {
    checkDuplicateId(resume.id, 'id');
  }

  // 2. Basics Section
  if (!resume.basics || typeof resume.basics !== 'object') {
    errors.push({ path: 'basics', message: 'basics section must be an object' });
  } else {
    const { basics } = resume;

    if (typeof basics.name !== 'string') {
      errors.push({ path: 'basics.name', message: 'basics.name must be a string' });
    } else if (!basics.name.trim()) {
      warnings.push({ path: 'basics.name', message: 'Candidate name is empty' });
    }

    if (typeof basics.email !== 'string') {
      errors.push({ path: 'basics.email', message: 'basics.email must be a string' });
    } else if (!basics.email.trim()) {
      warnings.push({ path: 'basics.email', message: 'Email address is missing' });
    }

    if (typeof basics.phone !== 'string') {
      errors.push({ path: 'basics.phone', message: 'basics.phone must be a string' });
    }

    if (!basics.location || typeof basics.location !== 'object') {
      errors.push({ path: 'basics.location', message: 'basics.location must be an object' });
    }

    if (!Array.isArray(basics.otherLinks)) {
      errors.push({ path: 'basics.otherLinks', message: 'basics.otherLinks must be an array' });
    }
  }

  // 3. Summary Section
  if (!resume.summary || typeof resume.summary !== 'object') {
    errors.push({ path: 'summary', message: 'summary section must be an object' });
  } else {
    if (typeof resume.summary.id !== 'string' || !resume.summary.id.trim()) {
      errors.push({ path: 'summary.id', message: 'summary.id must be a non-empty string' });
    } else {
      checkDuplicateId(resume.summary.id, 'summary.id');
    }

    if (typeof resume.summary.text !== 'string') {
      errors.push({ path: 'summary.text', message: 'summary.text must be a string' });
    } else if (!resume.summary.text.trim()) {
      warnings.push({ path: 'summary.text', message: 'Professional summary is empty' });
    }
  }

  // 4. Array Collections Check
  const arrayCollections = [
    'experience',
    'education',
    'skills',
    'projects',
    'certifications',
    'achievements',
    'customSections'
  ];

  for (const collectionName of arrayCollections) {
    if (!Array.isArray(resume[collectionName])) {
      errors.push({ path: collectionName, message: `${collectionName} must be an array` });
    }
  }

  // 5. Experience Entries Validation
  if (Array.isArray(resume.experience)) {
    if (resume.experience.length === 0) {
      warnings.push({ path: 'experience', message: 'No experience entries provided' });
    }

    resume.experience.forEach((exp, idx) => {
      const p = `experience[${idx}]`;
      if (!exp || typeof exp !== 'object') {
        errors.push({ path: p, message: 'Experience entry must be an object' });
        return;
      }

      if (typeof exp.id !== 'string' || !exp.id.trim()) {
        errors.push({ path: `${p}.id`, message: 'Experience entry ID must be a non-empty string' });
      } else {
        checkDuplicateId(exp.id, `${p}.id`);
      }

      if (!exp.role && !exp.company) {
        warnings.push({ path: p, message: 'Experience entry missing both role and company' });
      }

      if (!Array.isArray(exp.bullets)) {
        errors.push({ path: `${p}.bullets`, message: 'Experience bullets must be an array' });
      } else {
        if (exp.bullets.length === 0) {
          warnings.push({ path: `${p}.bullets`, message: 'Experience entry has no bullet points' });
        }

        exp.bullets.forEach((bullet, bIdx) => {
          const bp = `${p}.bullets[${bIdx}]`;
          if (!bullet || typeof bullet !== 'object') {
            errors.push({ path: bp, message: 'Bullet entry must be an object' });
            return;
          }
          if (typeof bullet.id !== 'string' || !bullet.id.trim()) {
            errors.push({ path: `${bp}.id`, message: 'Bullet ID must be a non-empty string' });
          } else {
            checkDuplicateId(bullet.id, `${bp}.id`);
          }
          if (typeof bullet.text !== 'string') {
            errors.push({ path: `${bp}.text`, message: 'Bullet text must be a string' });
          } else if (!bullet.text.trim()) {
            warnings.push({ path: `${bp}.text`, message: 'Bullet text is empty' });
          }
        });
      }
    });
  }

  // 6. Education Entries Validation
  if (Array.isArray(resume.education)) {
    resume.education.forEach((edu, idx) => {
      const p = `education[${idx}]`;
      if (!edu || typeof edu !== 'object') {
        errors.push({ path: p, message: 'Education entry must be an object' });
        return;
      }
      if (typeof edu.id !== 'string' || !edu.id.trim()) {
        errors.push({ path: `${p}.id`, message: 'Education ID must be a non-empty string' });
      } else {
        checkDuplicateId(edu.id, `${p}.id`);
      }
      if (!edu.institution && !edu.degree) {
        warnings.push({ path: p, message: 'Education entry missing institution and degree' });
      }
    });
  }

  // 7. Skills Categories Validation
  if (Array.isArray(resume.skills)) {
    resume.skills.forEach((cat, idx) => {
      const p = `skills[${idx}]`;
      if (!cat || typeof cat !== 'object') {
        errors.push({ path: p, message: 'Skill category must be an object' });
        return;
      }
      if (typeof cat.id !== 'string' || !cat.id.trim()) {
        errors.push({ path: `${p}.id`, message: 'Skill category ID must be a non-empty string' });
      } else {
        checkDuplicateId(cat.id, `${p}.id`);
      }
      if (!Array.isArray(cat.skills)) {
        errors.push({ path: `${p}.skills`, message: 'Skill category skills must be an array' });
      } else {
        cat.skills.forEach((skill, sIdx) => {
          if (skill && typeof skill === 'object' && skill.id) {
            checkDuplicateId(skill.id, `${p}.skills[${sIdx}].id`);
          }
        });
      }
    });
  }

  // 8. Projects Validation
  if (Array.isArray(resume.projects)) {
    resume.projects.forEach((proj, idx) => {
      const p = `projects[${idx}]`;
      if (!proj || typeof proj !== 'object') {
        errors.push({ path: p, message: 'Project entry must be an object' });
        return;
      }
      if (typeof proj.id !== 'string' || !proj.id.trim()) {
        errors.push({ path: `${p}.id`, message: 'Project ID must be a non-empty string' });
      } else {
        checkDuplicateId(proj.id, `${p}.id`);
      }
      if (!Array.isArray(proj.bullets)) {
        errors.push({ path: `${p}.bullets`, message: 'Project bullets must be an array' });
      } else {
        proj.bullets.forEach((bullet, bIdx) => {
          if (bullet && typeof bullet === 'object' && bullet.id) {
            checkDuplicateId(bullet.id, `${p}.bullets[${bIdx}].id`);
          }
        });
      }
    });
  }

  // 9. Certifications Validation
  if (Array.isArray(resume.certifications)) {
    resume.certifications.forEach((cert, idx) => {
      const p = `certifications[${idx}]`;
      if (!cert || typeof cert !== 'object') {
        errors.push({ path: p, message: 'Certification entry must be an object' });
        return;
      }
      if (typeof cert.id !== 'string' || !cert.id.trim()) {
        errors.push({ path: `${p}.id`, message: 'Certification ID must be a non-empty string' });
      } else {
        checkDuplicateId(cert.id, `${p}.id`);
      }
    });
  }

  // 10. Achievements Validation
  if (Array.isArray(resume.achievements)) {
    resume.achievements.forEach((ach, idx) => {
      const p = `achievements[${idx}]`;
      if (!ach || typeof ach !== 'object') {
        errors.push({ path: p, message: 'Achievement entry must be an object' });
        return;
      }
      if (typeof ach.id !== 'string' || !ach.id.trim()) {
        errors.push({ path: `${p}.id`, message: 'Achievement ID must be a non-empty string' });
      } else {
        checkDuplicateId(ach.id, `${p}.id`);
      }
    });
  }

  // 11. Custom Sections Validation
  if (Array.isArray(resume.customSections)) {
    resume.customSections.forEach((sec, idx) => {
      const p = `customSections[${idx}]`;
      if (!sec || typeof sec !== 'object') {
        errors.push({ path: p, message: 'Custom section must be an object' });
        return;
      }
      if (typeof sec.id !== 'string' || !sec.id.trim()) {
        errors.push({ path: `${p}.id`, message: 'Custom section ID must be a non-empty string' });
      } else {
        checkDuplicateId(sec.id, `${p}.id`);
      }
      if (!Array.isArray(sec.items)) {
        errors.push({ path: `${p}.items`, message: 'Custom section items must be an array' });
      } else {
        sec.items.forEach((item, itIdx) => {
          if (item && typeof item === 'object' && item.id) {
            checkDuplicateId(item.id, `${p}.items[${itIdx}].id`);
          }
        });
      }
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}
