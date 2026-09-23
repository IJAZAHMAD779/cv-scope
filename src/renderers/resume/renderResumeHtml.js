/**
 * Semantic HTML Resume Renderer
 * 
 * Transforms a CanonicalResume (or Resume Render Model) into clean,
 * deterministic, semantic HTML with strict XSS escaping and link sanitization.
 */

import { createResumeRenderModel } from './resumeRenderModel.js';

/**
 * Escapes characters with special meaning in HTML to prevent XSS.
 * 
 * @param {string} str - Raw string
 * @returns {string} Escaped HTML string
 */
export function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Validates and sanitizes URLs to prevent javascript: or data: pseudo-protocol injection.
 * 
 * @param {string} url - Candidate URL
 * @returns {string} Sanitized URL or empty string
 */
export function sanitizeUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  // Safe protocols: http, https, mailto, tel
  if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) {
    return escapeHtml(trimmed);
  }
  // Allow simple domain-relative or domain-like strings without protocols
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/.*)?$/i.test(trimmed)) {
    return escapeHtml(`https://${trimmed}`);
  }
  return '';
}

/**
 * Renders a canonical resume or render model to semantic HTML.
 * 
 * @param {Object} resumeOrModel - CanonicalResume or ResumeRenderModel
 * @param {Object} [options={}]
 * @param {boolean} [options.asDocument=false] - Whether to wrap in full <html> document structure
 * @param {string} [options.title='Resume'] - Document title if asDocument is true
 * @returns {string} Semantic HTML output
 */
export function renderResumeHtml(resumeOrModel, options = {}) {
  if (!resumeOrModel || typeof resumeOrModel !== 'object') {
    return '';
  }

  const isRenderModel = resumeOrModel.header && Array.isArray(resumeOrModel.sections);
  const model = isRenderModel ? resumeOrModel : createResumeRenderModel(resumeOrModel, options);

  const parts = [];

  // 1. Header (<header>)
  const headerParts = [];
  if (model.header?.name) {
    headerParts.push(`  <h1>${escapeHtml(model.header.name)}</h1>`);
  }

  const metaItems = [];
  if (Array.isArray(model.header?.contactItems)) {
    model.header.contactItems.forEach(item => {
      metaItems.push(`<span>${escapeHtml(item)}</span>`);
    });
  }
  if (Array.isArray(model.header?.links)) {
    model.header.links.forEach(link => {
      const safeHref = sanitizeUrl(link.url);
      const text = escapeHtml(link.display || link.url);
      if (safeHref) {
        metaItems.push(`<a href="${safeHref}" target="_blank" rel="noopener noreferrer">${text}</a>`);
      } else {
        metaItems.push(`<span>${text}</span>`);
      }
    });
  }

  if (metaItems.length > 0) {
    headerParts.push(`  <div class="resume-contact">\n    ${metaItems.join(' &bull; ')}\n  </div>`);
  }

  if (headerParts.length > 0) {
    parts.push(`<header class="resume-header">\n${headerParts.join('\n')}\n</header>`);
  }

  // 2. Sections (<section>)
  for (const section of model.sections) {
    const secParts = [];
    secParts.push(`  <h2>${escapeHtml(section.title)}</h2>`);

    switch (section.type) {
      case 'summary': {
        if (Array.isArray(section.items)) {
          section.items.forEach(it => {
            if (it.text) secParts.push(`  <p>${escapeHtml(it.text)}</p>`);
          });
        }
        break;
      }

      case 'experience': {
        if (Array.isArray(section.entries)) {
          section.entries.forEach(exp => {
            secParts.push('  <article class="resume-entry">');
            const role = escapeHtml(exp.role);
            const comp = escapeHtml(exp.company);
            const heading = [role, comp].filter(Boolean).join(' &ndash; ');
            if (heading) secParts.push(`    <h3>${heading}</h3>`);

            const meta = [escapeHtml(exp.dateRange), escapeHtml(exp.location)].filter(Boolean).join(' | ');
            if (meta) secParts.push(`    <div class="entry-meta">${meta}</div>`);

            if (Array.isArray(exp.bullets) && exp.bullets.length > 0) {
              secParts.push('    <ul>');
              exp.bullets.forEach(b => {
                if (b.text) secParts.push(`      <li>${escapeHtml(b.text)}</li>`);
              });
              secParts.push('    </ul>');
            }
            secParts.push('  </article>');
          });
        }
        break;
      }

      case 'education': {
        if (Array.isArray(section.entries)) {
          section.entries.forEach(edu => {
            secParts.push('  <article class="resume-entry">');
            const inst = escapeHtml(edu.institution);
            const deg = escapeHtml(edu.degreeField || [edu.degree, edu.field].filter(Boolean).join(' in '));
            const heading = [inst, deg].filter(Boolean).join(' &ndash; ');
            if (heading) secParts.push(`    <h3>${heading}</h3>`);

            const metaPartsArr = [escapeHtml(edu.dateRange), escapeHtml(edu.location)];
            if (edu.gpa) metaPartsArr.push(`GPA: ${escapeHtml(edu.gpa)}`);
            const meta = metaPartsArr.filter(Boolean).join(' | ');
            if (meta) secParts.push(`    <div class="entry-meta">${meta}</div>`);

            if (Array.isArray(edu.bullets) && edu.bullets.length > 0) {
              secParts.push('    <ul>');
              edu.bullets.forEach(b => {
                if (b.text) secParts.push(`      <li>${escapeHtml(b.text)}</li>`);
              });
              secParts.push('    </ul>');
            }
            secParts.push('  </article>');
          });
        }
        break;
      }

      case 'skills': {
        if (Array.isArray(section.groups)) {
          secParts.push('  <ul class="skills-list">');
          section.groups.forEach(g => {
            if (Array.isArray(g.skills) && g.skills.length > 0) {
              const skillNames = g.skills.map(escapeHtml).join(', ');
              const cat = g.category && g.category !== 'General'
                ? `<strong>${escapeHtml(g.category)}:</strong> `
                : '';
              secParts.push(`    <li>${cat}${skillNames}</li>`);
            }
          });
          secParts.push('  </ul>');
        }
        break;
      }

      case 'projects': {
        if (Array.isArray(section.entries)) {
          section.entries.forEach(proj => {
            secParts.push('  <article class="resume-entry">');
            const safeUrl = sanitizeUrl(proj.url);
            const nameEscaped = escapeHtml(proj.name);
            const titleHtml = safeUrl
              ? `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${nameEscaped}</a>`
              : nameEscaped;
            secParts.push(`    <h3>${titleHtml}</h3>`);

            if (Array.isArray(proj.technologies) && proj.technologies.length > 0) {
              secParts.push(`    <div class="entry-meta">${proj.technologies.map(escapeHtml).join(', ')}</div>`);
            }
            if (proj.description) {
              secParts.push(`    <p>${escapeHtml(proj.description)}</p>`);
            }
            if (Array.isArray(proj.bullets) && proj.bullets.length > 0) {
              secParts.push('    <ul>');
              proj.bullets.forEach(b => {
                if (b.text) secParts.push(`      <li>${escapeHtml(b.text)}</li>`);
              });
              secParts.push('    </ul>');
            }
            secParts.push('  </article>');
          });
        }
        break;
      }

      case 'certifications': {
        if (Array.isArray(section.entries)) {
          secParts.push('  <ul>');
          section.entries.forEach(cert => {
            const partsArr = [escapeHtml(cert.name), escapeHtml(cert.issuer), escapeHtml(cert.date)].filter(Boolean);
            if (partsArr.length > 0) {
              secParts.push(`    <li>${partsArr.join(' &ndash; ')}</li>`);
            }
          });
          secParts.push('  </ul>');
        }
        break;
      }

      case 'achievements': {
        if (Array.isArray(section.bullets)) {
          secParts.push('  <ul>');
          section.bullets.forEach(b => {
            if (b.text) secParts.push(`    <li>${escapeHtml(b.text)}</li>`);
          });
          secParts.push('  </ul>');
        }
        break;
      }

      case 'custom': {
        if (Array.isArray(section.items)) {
          if (section.isBullets) {
            secParts.push('  <ul>');
            section.items.forEach(it => {
              if (it.text) secParts.push(`    <li>${escapeHtml(it.text)}</li>`);
            });
            secParts.push('  </ul>');
          } else {
            section.items.forEach(it => {
              if (it.text) secParts.push(`  <p>${escapeHtml(it.text)}</p>`);
            });
          }
        }
        break;
      }

      default:
        break;
    }

    parts.push(`<section class="resume-section resume-section-${escapeHtml(section.type)}">\n${secParts.join('\n')}\n</section>`);
  }

  const bodyContent = parts.join('\n\n');

  if (options.asDocument) {
    const docTitle = escapeHtml(options.title || model.header?.name || 'Resume');
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${docTitle}</title>
  <style>
    @page { size: letter; margin: 0.75in; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #111; line-height: 1.45; margin: 0; padding: 24px; }
    h1 { font-size: 20pt; margin: 0 0 6px 0; }
    h2 { font-size: 13pt; text-transform: uppercase; border-bottom: 1px solid #222; padding-bottom: 2px; margin: 16px 0 8px 0; }
    h3 { font-size: 11pt; margin: 6px 0 2px 0; }
    p { margin: 4px 0; font-size: 10pt; }
    ul { margin: 4px 0 8px 18px; padding: 0; }
    li { margin-bottom: 3px; font-size: 10pt; }
    .resume-contact { font-size: 9.5pt; color: #444; margin-bottom: 12px; }
    .entry-meta { font-size: 9pt; color: #555; margin-bottom: 4px; font-style: italic; }
    a { color: #111; text-decoration: underline; }
    @media print {
      body { padding: 0; }
      @page { margin: 0.6in; }
    }
  </style>
</head>
<body>
${bodyContent}
</body>
</html>`;
  }

  return bodyContent;
}
