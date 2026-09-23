/**
 * Canonical Resume Compatibility Layer
 * 
 * Provides bi-directional conversion utilities between the Canonical Resume model
 * and legacy unstructured text / display structures.
 */

/**
 * Converts a CanonicalResume object into a clean, well-formatted plain text representation.
 * Preserves all content for backward compatibility with string-based operations.
 * 
 * @param {Object} resume - CanonicalResume object
 * @returns {string} Plain text representation
 */
export function canonicalResumeToText(resume) {
  if (!resume || typeof resume !== 'object') return '';

  const blocks = [];

  // 1. Header / Contact Info
  const headerLines = [];
  if (resume.basics?.name) {
    headerLines.push(resume.basics.name);
  }

  const contactParts = [];
  if (resume.basics?.email) contactParts.push(resume.basics.email);
  if (resume.basics?.phone) contactParts.push(resume.basics.phone);
  if (resume.basics?.location?.raw) {
    contactParts.push(resume.basics.location.raw);
  } else if (resume.basics?.location?.city || resume.basics?.location?.state) {
    const loc = [resume.basics.location.city, resume.basics.location.state].filter(Boolean).join(', ');
    if (loc) contactParts.push(loc);
  }
  if (resume.basics?.linkedin) contactParts.push(resume.basics.linkedin);
  if (resume.basics?.github) contactParts.push(resume.basics.github);
  if (resume.basics?.website) contactParts.push(resume.basics.website);
  if (Array.isArray(resume.basics?.otherLinks)) {
    resume.basics.otherLinks.forEach((link) => {
      if (link && !contactParts.includes(link)) contactParts.push(link);
    });
  }

  if (contactParts.length > 0) {
    headerLines.push(contactParts.join(' | '));
  }

  if (headerLines.length > 0) {
    blocks.push(headerLines.join('\n'));
  }

  // 2. Summary
  if (resume.summary?.text && resume.summary.text.trim()) {
    blocks.push(`SUMMARY\n${resume.summary.text.trim()}`);
  }

  // 3. Experience
  if (Array.isArray(resume.experience) && resume.experience.length > 0) {
    const expLines = ['EXPERIENCE'];
    resume.experience.forEach((exp) => {
      const titleParts = [];
      if (exp.role && exp.company) {
        titleParts.push(`${exp.role} - ${exp.company}`);
      } else if (exp.role || exp.company) {
        titleParts.push(exp.role || exp.company);
      }

      const metaParts = [];
      if (exp.startDate || exp.endDate) {
        const dates = [exp.startDate, exp.isCurrent ? 'Present' : exp.endDate].filter(Boolean).join(' - ');
        if (dates) metaParts.push(dates);
      }
      if (exp.location) metaParts.push(exp.location);

      if (titleParts.length > 0 && metaParts.length > 0) {
        expLines.push(`${titleParts.join('')} (${metaParts.join(', ')})`);
      } else if (titleParts.length > 0) {
        expLines.push(titleParts.join(''));
      }

      if (Array.isArray(exp.bullets)) {
        exp.bullets.forEach((b) => {
          const text = typeof b === 'string' ? b : b.text;
          if (text && text.trim()) {
            expLines.push(`• ${text.trim()}`);
          }
        });
      }
      expLines.push('');
    });
    blocks.push(expLines.join('\n').trim());
  }

  // 4. Education
  if (Array.isArray(resume.education) && resume.education.length > 0) {
    const eduLines = ['EDUCATION'];
    resume.education.forEach((edu) => {
      const degParts = [edu.degree, edu.field].filter(Boolean).join(' in ');
      const header = [edu.institution, degParts].filter(Boolean).join(' - ');

      const meta = [];
      if (edu.startDate || edu.endDate) {
        meta.push([edu.startDate, edu.endDate].filter(Boolean).join(' - '));
      }
      if (edu.location) meta.push(edu.location);
      if (edu.gpa) meta.push(`GPA: ${edu.gpa}`);

      const line = meta.length > 0 ? `${header} (${meta.join(', ')})` : header;
      if (line) eduLines.push(line);

      if (Array.isArray(edu.details)) {
        edu.details.forEach((d) => {
          if (d && d.trim()) eduLines.push(`• ${d.trim()}`);
        });
      }
    });
    blocks.push(eduLines.join('\n').trim());
  }

  // 5. Skills
  if (Array.isArray(resume.skills) && resume.skills.length > 0) {
    const skillLines = ['SKILLS'];
    resume.skills.forEach((sc) => {
      const skillNames = (sc.skills || [])
        .map((s) => (typeof s === 'string' ? s : s.name))
        .filter(Boolean);

      if (skillNames.length > 0) {
        if (sc.category && sc.category !== 'General') {
          skillLines.push(`${sc.category}: ${skillNames.join(', ')}`);
        } else {
          skillLines.push(skillNames.join(', '));
        }
      }
    });
    blocks.push(skillLines.join('\n').trim());
  }

  // 6. Projects
  if (Array.isArray(resume.projects) && resume.projects.length > 0) {
    const projLines = ['PROJECTS'];
    resume.projects.forEach((proj) => {
      const tech = proj.technologies?.length > 0 ? ` (${proj.technologies.join(', ')})` : '';
      projLines.push(`${proj.name}${tech}`);
      if (proj.description) projLines.push(proj.description);
      if (Array.isArray(proj.bullets)) {
        proj.bullets.forEach((b) => {
          const text = typeof b === 'string' ? b : b.text;
          if (text && text.trim()) projLines.push(`• ${text.trim()}`);
        });
      }
      projLines.push('');
    });
    blocks.push(projLines.join('\n').trim());
  }

  // 7. Certifications
  if (Array.isArray(resume.certifications) && resume.certifications.length > 0) {
    const certLines = ['CERTIFICATIONS'];
    resume.certifications.forEach((c) => {
      const parts = [c.name, c.issuer, c.date].filter(Boolean).join(' - ');
      if (parts) certLines.push(`• ${parts}`);
    });
    blocks.push(certLines.join('\n').trim());
  }

  // 8. Achievements
  if (Array.isArray(resume.achievements) && resume.achievements.length > 0) {
    const achLines = ['ACHIEVEMENTS'];
    resume.achievements.forEach((a) => {
      const text = typeof a === 'string' ? a : a.text;
      if (text) achLines.push(`• ${text}`);
    });
    blocks.push(achLines.join('\n').trim());
  }

  // 9. Custom Sections
  if (Array.isArray(resume.customSections)) {
    resume.customSections.forEach((cs) => {
      const lines = [cs.title.toUpperCase()];
      if (Array.isArray(cs.items)) {
        cs.items.forEach((it) => {
          const text = typeof it === 'string' ? it : it.text;
          if (text) {
            lines.push(cs.type === 'bullets' ? `• ${text}` : text);
          }
        });
      }
      blocks.push(lines.join('\n').trim());
    });
  }

  return blocks.join('\n\n');
}

/**
 * Converts a CanonicalResume object into the legacy view structure expected
 * by ImprovedDraftPreview.jsx: { name, contactItems, sections: [{ title, items: [{ type, text }] }] }
 * 
 * @param {Object} resume - CanonicalResume object
 * @returns {{ name: string, contactItems: string[], sections: Array<{ title: string, items: Array<{ type: string, text: string }> }> }}
 */
export function canonicalResumeToLegacyStructure(resume) {
  if (!resume || typeof resume !== 'object') {
    return { name: 'Candidate Resume', contactItems: [], sections: [] };
  }

  const name = resume.basics?.name || 'Candidate Resume';
  const contactItems = [];

  if (resume.basics?.email) contactItems.push(resume.basics.email);
  if (resume.basics?.phone) contactItems.push(resume.basics.phone);
  if (resume.basics?.location?.raw) {
    contactItems.push(resume.basics.location.raw);
  } else if (resume.basics?.location?.city || resume.basics?.location?.state) {
    const loc = [resume.basics.location.city, resume.basics.location.state].filter(Boolean).join(', ');
    if (loc) contactItems.push(loc);
  }
  if (resume.basics?.linkedin) contactItems.push(resume.basics.linkedin);
  if (resume.basics?.github) contactItems.push(resume.basics.github);
  if (resume.basics?.website) contactItems.push(resume.basics.website);

  const sections = [];

  // Summary
  if (resume.summary?.text) {
    sections.push({
      title: 'SUMMARY',
      items: [{ type: 'paragraph', text: resume.summary.text }]
    });
  }

  // Experience
  if (Array.isArray(resume.experience) && resume.experience.length > 0) {
    const items = [];
    resume.experience.forEach((exp) => {
      const heading = [exp.role, exp.company].filter(Boolean).join(' — ');
      const dates = [exp.startDate, exp.isCurrent ? 'Present' : exp.endDate].filter(Boolean).join(' - ');
      const sub = dates ? `${heading} (${dates})` : heading;
      if (sub) items.push({ type: 'subheading', text: sub });

      if (Array.isArray(exp.bullets)) {
        exp.bullets.forEach((b) => {
          items.push({ type: 'bullet', text: typeof b === 'string' ? b : b.text });
        });
      }
    });
    sections.push({ title: 'EXPERIENCE', items });
  }

  // Education
  if (Array.isArray(resume.education) && resume.education.length > 0) {
    const items = [];
    resume.education.forEach((edu) => {
      const deg = [edu.degree, edu.field].filter(Boolean).join(' in ');
      const head = [edu.institution, deg].filter(Boolean).join(' — ');
      if (head) items.push({ type: 'subheading', text: head });
      if (Array.isArray(edu.details)) {
        edu.details.forEach((d) => items.push({ type: 'bullet', text: d }));
      }
    });
    sections.push({ title: 'EDUCATION', items });
  }

  // Skills
  if (Array.isArray(resume.skills) && resume.skills.length > 0) {
    const items = [];
    resume.skills.forEach((sc) => {
      const list = (sc.skills || []).map((s) => (typeof s === 'string' ? s : s.name)).join(', ');
      if (sc.category && sc.category !== 'General') {
        items.push({ type: 'paragraph', text: `${sc.category}: ${list}` });
      } else {
        items.push({ type: 'paragraph', text: list });
      }
    });
    sections.push({ title: 'SKILLS', items });
  }

  // Projects
  if (Array.isArray(resume.projects) && resume.projects.length > 0) {
    const items = [];
    resume.projects.forEach((proj) => {
      items.push({ type: 'subheading', text: proj.name });
      if (proj.description) items.push({ type: 'paragraph', text: proj.description });
      if (Array.isArray(proj.bullets)) {
        proj.bullets.forEach((b) => {
          items.push({ type: 'bullet', text: typeof b === 'string' ? b : b.text });
        });
      }
    });
    sections.push({ title: 'PROJECTS', items });
  }

  // Custom Sections
  if (Array.isArray(resume.customSections)) {
    resume.customSections.forEach((cs) => {
      const items = (cs.items || []).map((it) => ({
        type: cs.type === 'bullets' ? 'bullet' : 'paragraph',
        text: typeof it === 'string' ? it : it.text
      }));
      sections.push({ title: cs.title, items });
    });
  }

  return { name, contactItems, sections };
}
