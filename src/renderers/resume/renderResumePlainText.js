/**
 * Plain Text Resume Renderer
 * 
 * Transforms a CanonicalResume (or Resume Render Model) into clean,
 * standardized, ATS-friendly plain text.
 */

import { createResumeRenderModel } from './resumeRenderModel.js';

/**
 * Renders a canonical resume or render model to clean plain text.
 * 
 * @param {Object} resumeOrModel - CanonicalResume or ResumeRenderModel
 * @param {Object} [options={}]
 * @returns {string} Clean plain-text representation
 */
export function renderResumePlainText(resumeOrModel, options = {}) {
  if (!resumeOrModel || typeof resumeOrModel !== 'object') {
    return '';
  }

  // Detect if already a render model (has header & sections array)
  const isRenderModel = resumeOrModel.header && Array.isArray(resumeOrModel.sections);
  const model = isRenderModel ? resumeOrModel : createResumeRenderModel(resumeOrModel, options);

  const blocks = [];

  // 1. Header (Name, Contacts, Links)
  const headerLines = [];
  if (model.header?.name) {
    headerLines.push(model.header.name);
  }

  const contactLineParts = [];
  if (Array.isArray(model.header?.contactItems)) {
    contactLineParts.push(...model.header.contactItems);
  }
  if (Array.isArray(model.header?.links)) {
    model.header.links.forEach(l => {
      const text = l.display || l.url;
      if (text && !contactLineParts.includes(text)) {
        contactLineParts.push(text);
      }
    });
  }

  if (contactLineParts.length > 0) {
    headerLines.push(contactLineParts.join(' | '));
  }

  if (headerLines.length > 0) {
    blocks.push(headerLines.join('\n'));
  }

  // 2. Sections
  for (const section of model.sections) {
    const sectionLines = [section.title.toUpperCase()];

    switch (section.type) {
      case 'summary': {
        if (Array.isArray(section.items)) {
          section.items.forEach(item => {
            if (item.text) sectionLines.push(item.text);
          });
        }
        break;
      }

      case 'experience': {
        if (Array.isArray(section.entries)) {
          section.entries.forEach(exp => {
            const roleCompany = [exp.role, exp.company].filter(Boolean).join(' - ');
            const meta = [exp.dateRange, exp.location].filter(Boolean).join(', ');
            const heading = meta ? `${roleCompany} (${meta})` : roleCompany;
            if (heading) sectionLines.push(heading);

            if (Array.isArray(exp.bullets)) {
              exp.bullets.forEach(b => {
                if (b.text) sectionLines.push(`• ${b.text}`);
              });
            }
            sectionLines.push('');
          });
        }
        break;
      }

      case 'education': {
        if (Array.isArray(section.entries)) {
          section.entries.forEach(edu => {
            const deg = edu.degreeField || [edu.degree, edu.field].filter(Boolean).join(' in ');
            const instDeg = [edu.institution, deg].filter(Boolean).join(' - ');
            const meta = [edu.dateRange, edu.location, edu.gpa ? `GPA: ${edu.gpa}` : ''].filter(Boolean).join(', ');
            const heading = meta ? `${instDeg} (${meta})` : instDeg;
            if (heading) sectionLines.push(heading);

            if (Array.isArray(edu.bullets)) {
              edu.bullets.forEach(b => {
                if (b.text) sectionLines.push(`• ${b.text}`);
              });
            }
          });
        }
        break;
      }

      case 'skills': {
        if (Array.isArray(section.groups)) {
          section.groups.forEach(g => {
            if (Array.isArray(g.skills) && g.skills.length > 0) {
              const skillStr = g.skills.join(', ');
              if (g.category && g.category !== 'General') {
                sectionLines.push(`${g.category}: ${skillStr}`);
              } else {
                sectionLines.push(skillStr);
              }
            }
          });
        }
        break;
      }

      case 'projects': {
        if (Array.isArray(section.entries)) {
          section.entries.forEach(proj => {
            const techStr = proj.technologies?.length > 0 ? ` (${proj.technologies.join(', ')})` : '';
            sectionLines.push(`${proj.name}${techStr}`);
            if (proj.description) sectionLines.push(proj.description);

            if (Array.isArray(proj.bullets)) {
              proj.bullets.forEach(b => {
                if (b.text) sectionLines.push(`• ${b.text}`);
              });
            }
            sectionLines.push('');
          });
        }
        break;
      }

      case 'certifications': {
        if (Array.isArray(section.entries)) {
          section.entries.forEach(cert => {
            const parts = [cert.name, cert.issuer, cert.date].filter(Boolean).join(' - ');
            if (parts) sectionLines.push(`• ${parts}`);
          });
        }
        break;
      }

      case 'achievements': {
        if (Array.isArray(section.bullets)) {
          section.bullets.forEach(b => {
            if (b.text) sectionLines.push(`• ${b.text}`);
          });
        }
        break;
      }

      case 'custom': {
        if (Array.isArray(section.items)) {
          section.items.forEach(it => {
            if (it.text) {
              sectionLines.push(it.type === 'bullet' ? `• ${it.text}` : it.text);
            }
          });
        }
        break;
      }

      default:
        break;
    }

    const cleaned = sectionLines.join('\n').trim();
    if (cleaned.length > section.title.length) {
      blocks.push(cleaned);
    }
  }

  return blocks.join('\n\n');
}
