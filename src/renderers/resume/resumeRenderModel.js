/**
 * Resume Render Model
 * 
 * Transforms a CanonicalResume into a deterministic, presentation-ready,
 * renderer-neutral model. Preserves all entity IDs and content without
 * embedding any visual styles (no CSS, no DOM, no Tailwind, no PDF/LaTeX tokens).
 */

export const DEFAULT_SECTION_ORDER = [
  'summary',
  'experience',
  'education',
  'skills',
  'projects',
  'certifications',
  'achievements',
  'customSections'
];

export const DEFAULT_SECTION_TITLES = {
  summary: 'Summary',
  experience: 'Experience',
  education: 'Education',
  skills: 'Skills',
  projects: 'Projects',
  certifications: 'Certifications',
  achievements: 'Achievements'
};

/**
 * Helper to format date ranges deterministically.
 */
function formatDateRange(startDate, endDate, isCurrent = false) {
  const start = (startDate || '').trim();
  const end = isCurrent ? 'Present' : (endDate || '').trim();
  if (start && end) return `${start} – ${end}`;
  if (start) return start;
  if (end) return end;
  return '';
}

/**
 * Creates a renderer-neutral presentation model from a CanonicalResume object.
 * 
 * @param {Object} canonicalResume - Canonical resume model
 * @param {Object} [options={}]
 * @param {string[]} [options.sectionOrder] - Custom section ordering policy
 * @param {boolean} [options.includeEmptySections=false] - Whether to include empty sections
 * @returns {Object} Renderer-neutral Resume Render Model
 */
export function createResumeRenderModel(canonicalResume, options = {}) {
  const resume = canonicalResume && typeof canonicalResume === 'object' ? canonicalResume : {};
  const sectionOrder = Array.isArray(options.sectionOrder) ? options.sectionOrder : DEFAULT_SECTION_ORDER;
  const includeEmpty = Boolean(options.includeEmptySections);

  // 1. Header & Contact presentation
  const basics = resume.basics || {};
  const contactItems = [];

  if (basics.email) contactItems.push(basics.email.trim());
  if (basics.phone) contactItems.push(basics.phone.trim());

  if (basics.location?.raw) {
    contactItems.push(basics.location.raw.trim());
  } else if (basics.location?.city || basics.location?.state) {
    const loc = [basics.location.city, basics.location.state].filter(Boolean).map(s => s.trim()).join(', ');
    if (loc) contactItems.push(loc);
  }

  const links = [];
  if (basics.linkedin) {
    links.push({
      label: 'LinkedIn',
      url: basics.linkedin.trim(),
      display: basics.linkedin.trim().replace(/^https?:\/\/(www\.)?linkedin\.com\/in\//i, 'linkedin.com/in/')
    });
  }
  if (basics.github) {
    links.push({
      label: 'GitHub',
      url: basics.github.trim(),
      display: basics.github.trim().replace(/^https?:\/\/(www\.)?github\.com\//i, 'github.com/')
    });
  }
  if (basics.website) {
    links.push({
      label: 'Website',
      url: basics.website.trim(),
      display: basics.website.trim().replace(/^https?:\/\//i, '')
    });
  }
  if (Array.isArray(basics.otherLinks)) {
    basics.otherLinks.forEach((link, idx) => {
      if (typeof link === 'string' && link.trim()) {
        const url = link.trim();
        links.push({
          label: `Link ${idx + 1}`,
          url,
          display: url.replace(/^https?:\/\//i, '')
        });
      }
    });
  }

  const header = {
    name: (basics.name || '').trim(),
    contactItems,
    links
  };

  // 2. Build sections map
  const sectionMap = {
    summary: () => {
      const text = (resume.summary?.text || '').trim();
      if (!text && !includeEmpty) return null;
      return {
        id: resume.summary?.id || 'sec_summary',
        type: 'summary',
        title: DEFAULT_SECTION_TITLES.summary,
        items: text ? [{ type: 'paragraph', text }] : []
      };
    },

    experience: () => {
      const expList = Array.isArray(resume.experience) ? resume.experience : [];
      const validExps = expList.filter(exp => exp && typeof exp === 'object');
      if (validExps.length === 0 && !includeEmpty) return null;

      const entries = validExps.map((exp, idx) => {
        const bullets = (Array.isArray(exp.bullets) ? exp.bullets : []).filter(Boolean).map((b, bIdx) => {
          if (typeof b === 'string') {
            return { id: `${exp.id || `exp_${idx}`}_b_${bIdx}`, text: b.trim() };
          }
          return { id: b.id || `${exp.id || `exp_${idx}`}_b_${bIdx}`, text: (b.text || '').trim() };
        }).filter(b => b.text.length > 0);

        return {
          id: exp.id || `exp_${idx}`,
          role: (exp.role || '').trim(),
          company: (exp.company || '').trim(),
          location: (exp.location || '').trim(),
          dateRange: formatDateRange(exp.startDate, exp.endDate, exp.isCurrent),
          isCurrent: Boolean(exp.isCurrent),
          bullets
        };
      });

      return {
        id: 'sec_experience',
        type: 'experience',
        title: DEFAULT_SECTION_TITLES.experience,
        entries
      };
    },

    education: () => {
      const eduList = Array.isArray(resume.education) ? resume.education : [];
      const validEdus = eduList.filter(edu => edu && typeof edu === 'object');
      if (validEdus.length === 0 && !includeEmpty) return null;

      const entries = validEdus.map((edu, idx) => {
        const degreeField = [edu.degree, edu.field].filter(Boolean).map(s => s.trim()).join(' in ');
        const bullets = (Array.isArray(edu.details) ? edu.details : []).filter(Boolean).map((d, dIdx) => ({
          id: `${edu.id || `edu_${idx}`}_d_${dIdx}`,
          text: (typeof d === 'string' ? d : d.text || '').trim()
        })).filter(b => b.text.length > 0);

        return {
          id: edu.id || `edu_${idx}`,
          institution: (edu.institution || '').trim(),
          degree: (edu.degree || '').trim(),
          field: (edu.field || '').trim(),
          degreeField,
          location: (edu.location || '').trim(),
          dateRange: formatDateRange(edu.startDate, edu.endDate),
          gpa: (edu.gpa || '').trim(),
          bullets
        };
      });

      return {
        id: 'sec_education',
        type: 'education',
        title: DEFAULT_SECTION_TITLES.education,
        entries
      };
    },

    skills: () => {
      const skillList = Array.isArray(resume.skills) ? resume.skills : [];
      const validSkills = skillList.filter(sc => sc && typeof sc === 'object');
      if (validSkills.length === 0 && !includeEmpty) return null;

      const groups = validSkills.map((sc, idx) => {
        const rawSkills = Array.isArray(sc.skills) ? sc.skills : [];
        const skillNames = rawSkills.map(s => {
          if (typeof s === 'string') return s.trim();
          return (s?.name || '').trim();
        }).filter(Boolean);

        return {
          id: sc.id || `skill_${idx}`,
          category: (sc.category || 'General').trim(),
          skills: skillNames
        };
      }).filter(g => g.skills.length > 0 || includeEmpty);

      if (groups.length === 0 && !includeEmpty) return null;

      return {
        id: 'sec_skills',
        type: 'skills',
        title: DEFAULT_SECTION_TITLES.skills,
        groups
      };
    },

    projects: () => {
      const projList = Array.isArray(resume.projects) ? resume.projects : [];
      const validProjs = projList.filter(proj => proj && typeof proj === 'object');
      if (validProjs.length === 0 && !includeEmpty) return null;

      const entries = validProjs.map((proj, idx) => {
        const bullets = (Array.isArray(proj.bullets) ? proj.bullets : []).filter(Boolean).map((b, bIdx) => {
          if (typeof b === 'string') {
            return { id: `${proj.id || `proj_${idx}`}_b_${bIdx}`, text: b.trim() };
          }
          return { id: b.id || `${proj.id || `proj_${idx}`}_b_${bIdx}`, text: (b.text || '').trim() };
        }).filter(b => b.text.length > 0);

        const technologies = Array.isArray(proj.technologies)
          ? proj.technologies.map(t => (typeof t === 'string' ? t.trim() : '')).filter(Boolean)
          : [];

        return {
          id: proj.id || `proj_${idx}`,
          name: (proj.name || '').trim(),
          description: (proj.description || '').trim(),
          technologies,
          url: (proj.url || '').trim(),
          bullets
        };
      });

      return {
        id: 'sec_projects',
        type: 'projects',
        title: DEFAULT_SECTION_TITLES.projects,
        entries
      };
    },

    certifications: () => {
      const certList = Array.isArray(resume.certifications) ? resume.certifications : [];
      const validCerts = certList.filter(cert => cert && typeof cert === 'object');
      if (validCerts.length === 0 && !includeEmpty) return null;

      const entries = validCerts.map((cert, idx) => ({
        id: cert.id || `cert_${idx}`,
        name: (cert.name || '').trim(),
        issuer: (cert.issuer || '').trim(),
        date: (cert.date || '').trim(),
        url: (cert.url || '').trim()
      })).filter(c => c.name.length > 0 || includeEmpty);

      if (entries.length === 0 && !includeEmpty) return null;

      return {
        id: 'sec_certifications',
        type: 'certifications',
        title: DEFAULT_SECTION_TITLES.certifications,
        entries
      };
    },

    achievements: () => {
      const achList = Array.isArray(resume.achievements) ? resume.achievements : [];
      const validAchs = achList.filter(Boolean);
      if (validAchs.length === 0 && !includeEmpty) return null;

      const bullets = validAchs.map((ach, idx) => {
        if (typeof ach === 'string') {
          return { id: `ach_${idx}`, text: ach.trim() };
        }
        return { id: ach.id || `ach_${idx}`, text: (ach.text || '').trim() };
      }).filter(a => a.text.length > 0 || includeEmpty);

      if (bullets.length === 0 && !includeEmpty) return null;

      return {
        id: 'sec_achievements',
        type: 'achievements',
        title: DEFAULT_SECTION_TITLES.achievements,
        bullets
      };
    },

    customSections: () => {
      const customList = Array.isArray(resume.customSections) ? resume.customSections : [];
      const validCustoms = customList.filter(cs => cs && typeof cs === 'object');
      if (validCustoms.length === 0) return [];

      return validCustoms.map((cs, idx) => {
        const items = (Array.isArray(cs.items) ? cs.items : []).filter(Boolean).map((it, itIdx) => {
          if (typeof it === 'string') {
            return {
              id: `${cs.id || `csec_${idx}`}_it_${itIdx}`,
              type: cs.type === 'bullets' ? 'bullet' : 'paragraph',
              text: it.trim()
            };
          }
          return {
            id: it.id || `${cs.id || `csec_${idx}`}_it_${itIdx}`,
            type: cs.type === 'bullets' ? 'bullet' : 'paragraph',
            text: (it.text || '').trim()
          };
        }).filter(it => it.text.length > 0 || includeEmpty);

        return {
          id: cs.id || `csec_${idx}`,
          type: 'custom',
          title: (cs.title || 'Additional Information').trim(),
          isBullets: cs.type === 'bullets',
          items
        };
      }).filter(cs => cs.items.length > 0 || includeEmpty);
    }
  };

  // 3. Assemble sections in requested policy order
  const orderedSections = [];

  for (const key of sectionOrder) {
    if (key === 'customSections') {
      const customList = sectionMap.customSections();
      if (Array.isArray(customList)) {
        orderedSections.push(...customList);
      }
    } else if (typeof sectionMap[key] === 'function') {
      const sec = sectionMap[key]();
      if (sec) {
        orderedSections.push(sec);
      }
    }
  }

  return {
    id: resume.id || 'doc_resume',
    header,
    sections: orderedSections
  };
}
