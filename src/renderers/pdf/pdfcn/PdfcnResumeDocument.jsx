/**
 * pdfcn Resume Document Template
 * 
 * Clean, high-fidelity, single-column professional resume layout.
 * Built with accessible semantic components for the pdfcn / Takumi engine.
 * Consumes CanonicalResume or ResumeRenderModel directly without raw-text re-parsing.
 */

import { createResumeRenderModel } from '../../resume/resumeRenderModel.js';
import { sanitizeUrl } from '../../resume/renderResumeHtml.js';

/**
 * Common styling tokens for the document
 */
const styles = {
  document: {
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    color: '#0f172a',
    backgroundColor: '#ffffff',
    lineHeight: 1.45,
    fontSize: '9.5pt',
    padding: '0',
    width: '100%'
  },
  header: {
    textAlign: 'center',
    marginBottom: '16px',
    borderBottom: '1.5px solid #0f172a',
    paddingBottom: '12px'
  },
  name: {
    fontSize: '20pt',
    fontWeight: '800',
    color: '#0f172a',
    margin: '0 0 4px 0',
    letterSpacing: '-0.02em'
  },
  contactLine: {
    fontSize: '8.5pt',
    color: '#475569',
    marginTop: '4px',
    display: 'flex',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: '6px'
  },
  link: {
    color: '#0f172a',
    textDecoration: 'none'
  },
  section: {
    marginBottom: '14px',
    pageBreakInside: 'avoid',
    breakInside: 'avoid'
  },
  sectionHeading: {
    fontSize: '11pt',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    color: '#0f172a',
    borderBottom: '1px solid #cbd5e1',
    paddingBottom: '3px',
    marginBottom: '8px'
  },
  entry: {
    marginBottom: '9px',
    pageBreakInside: 'avoid',
    breakInside: 'avoid'
  },
  entryHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: '2px'
  },
  entryTitle: {
    fontSize: '9.5pt',
    fontWeight: '700',
    color: '#0f172a'
  },
  entrySubtitle: {
    fontSize: '9pt',
    fontWeight: '500',
    color: '#334155'
  },
  entryMeta: {
    fontSize: '8.5pt',
    color: '#64748b',
    textAlign: 'right'
  },
  bulletList: {
    margin: '3px 0 0 0',
    paddingLeft: '16px'
  },
  bulletItem: {
    fontSize: '9pt',
    color: '#334155',
    marginBottom: '2.5px',
    lineHeight: 1.4
  },
  paragraph: {
    fontSize: '9pt',
    color: '#334155',
    margin: '2px 0 4px 0',
    lineHeight: 1.45
  },
  skillsGroup: {
    marginBottom: '4px',
    fontSize: '9pt',
    lineHeight: 1.4
  },
  skillsCategory: {
    fontWeight: '700',
    color: '#0f172a'
  },
  skillsList: {
    color: '#334155'
  }
};

/**
 * Formats hyperlinks safely with validated schemes.
 */
function getSafeLink(url) {
  if (!url) return null;
  const safe = sanitizeUrl(url);
  return safe || null;
}

/**
 * Main pdfcn Resume Document Component
 * 
 * @param {Object} props
 * @param {Object} props.resumeOrModel - CanonicalResume or ResumeRenderModel
 */
export default function PdfcnResumeDocument({ resumeOrModel }) {
  if (!resumeOrModel) {
    return <main style={styles.document}><p>No resume content available.</p></main>;
  }

  // Use render model directly if already normalized, else normalize from canonical
  const model = resumeOrModel.header && Array.isArray(resumeOrModel.sections)
    ? resumeOrModel
    : createResumeRenderModel(resumeOrModel);

  const { header, sections } = model;

  // Build contact items and links
  const contactParts = [];
  if (Array.isArray(header.contactItems)) {
    header.contactItems.forEach(item => {
      if (item && item.includes('@')) {
        contactParts.push({ text: item, href: `mailto:${item}` });
      } else if (item && /^\+?[\d\s().-]{7,}$/.test(item)) {
        contactParts.push({ text: item, href: `tel:${item.replace(/[^\d+]/g, '')}` });
      } else {
        contactParts.push({ text: item, href: null });
      }
    });
  }

  if (Array.isArray(header.links)) {
    header.links.forEach(l => {
      const href = getSafeLink(l.url);
      contactParts.push({ text: l.display || l.url, href });
    });
  }

  return (
    <main style={styles.document}>
      {/* 1. Candidate Header */}
      {header.name && (
        <header style={styles.header}>
          <h1 style={styles.name}>{header.name}</h1>
          {contactParts.length > 0 && (
            <div style={styles.contactLine}>
              {contactParts.map((item, idx) => (
                <span key={idx}>
                  {idx > 0 && <span style={{ margin: '0 4px', color: '#94a3b8' }}>•</span>}
                  {item.href ? (
                    <a href={item.href} style={styles.link}>
                      {item.text}
                    </a>
                  ) : (
                    <span>{item.text}</span>
                  )}
                </span>
              ))}
            </div>
          )}
        </header>
      )}

      {/* 2. Structured Sections */}
      {sections.map((section) => {
        return (
          <section key={section.id || section.type} style={styles.section}>
            <h2 style={styles.sectionHeading}>{section.title}</h2>

            {/* Summary */}
            {section.type === 'summary' && Array.isArray(section.items) && (
              <div>
                {section.items.map((it, idx) => (
                  <p key={idx} style={styles.paragraph}>{it.text}</p>
                ))}
              </div>
            )}

            {/* Experience */}
            {section.type === 'experience' && Array.isArray(section.entries) && (
              <div>
                {section.entries.map((exp) => (
                  <article key={exp.id} style={styles.entry}>
                    <div style={styles.entryHeader}>
                      <div>
                        <span style={styles.entryTitle}>{exp.role}</span>
                        {exp.company && <span style={styles.entrySubtitle}> — {exp.company}</span>}
                      </div>
                      <div style={styles.entryMeta}>
                        {[exp.dateRange, exp.location].filter(Boolean).join(' | ')}
                      </div>
                    </div>

                    {Array.isArray(exp.bullets) && exp.bullets.length > 0 && (
                      <ul style={styles.bulletList}>
                        {exp.bullets.map((b) => (
                          <li key={b.id} style={styles.bulletItem}>{b.text}</li>
                        ))}
                      </ul>
                    )}
                  </article>
                ))}
              </div>
            )}

            {/* Education */}
            {section.type === 'education' && Array.isArray(section.entries) && (
              <div>
                {section.entries.map((edu) => (
                  <article key={edu.id} style={styles.entry}>
                    <div style={styles.entryHeader}>
                      <div>
                        <span style={styles.entryTitle}>{edu.institution}</span>
                        {edu.degreeField && <span style={styles.entrySubtitle}> — {edu.degreeField}</span>}
                      </div>
                      <div style={styles.entryMeta}>
                        {[edu.dateRange, edu.location, edu.gpa ? `GPA: ${edu.gpa}` : ''].filter(Boolean).join(' | ')}
                      </div>
                    </div>

                    {Array.isArray(edu.bullets) && edu.bullets.length > 0 && (
                      <ul style={styles.bulletList}>
                        {edu.bullets.map((b) => (
                          <li key={b.id} style={styles.bulletItem}>{b.text}</li>
                        ))}
                      </ul>
                    )}
                  </article>
                ))}
              </div>
            )}

            {/* Skills */}
            {section.type === 'skills' && Array.isArray(section.groups) && (
              <div>
                {section.groups.map((g) => (
                  <div key={g.id} style={styles.skillsGroup}>
                    {g.category && g.category !== 'General' && (
                      <span style={styles.skillsCategory}>{g.category}: </span>
                    )}
                    <span style={styles.skillsList}>{g.skills.join(', ')}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Projects */}
            {section.type === 'projects' && Array.isArray(section.entries) && (
              <div>
                {section.entries.map((proj) => {
                  const safeProjUrl = getSafeLink(proj.url);
                  return (
                    <article key={proj.id} style={styles.entry}>
                      <div style={styles.entryHeader}>
                        <div>
                          {safeProjUrl ? (
                            <a href={safeProjUrl} style={{ ...styles.entryTitle, textDecoration: 'underline' }}>
                              {proj.name}
                            </a>
                          ) : (
                            <span style={styles.entryTitle}>{proj.name}</span>
                          )}
                          {proj.technologies?.length > 0 && (
                            <span style={styles.entrySubtitle}> ({proj.technologies.join(', ')})</span>
                          )}
                        </div>
                      </div>

                      {proj.description && (
                        <p style={styles.paragraph}>{proj.description}</p>
                      )}

                      {Array.isArray(proj.bullets) && proj.bullets.length > 0 && (
                        <ul style={styles.bulletList}>
                          {proj.bullets.map((b) => (
                            <li key={b.id} style={styles.bulletItem}>{b.text}</li>
                          ))}
                        </ul>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {/* Certifications */}
            {section.type === 'certifications' && Array.isArray(section.entries) && (
              <ul style={styles.bulletList}>
                {section.entries.map((cert) => (
                  <li key={cert.id} style={styles.bulletItem}>
                    <span style={{ fontWeight: '600', color: '#0f172a' }}>{cert.name}</span>
                    {[cert.issuer, cert.date].filter(Boolean).length > 0 && (
                      <span> — {[cert.issuer, cert.date].filter(Boolean).join(' | ')}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {/* Achievements */}
            {section.type === 'achievements' && Array.isArray(section.bullets) && (
              <ul style={styles.bulletList}>
                {section.bullets.map((ach) => (
                  <li key={ach.id} style={styles.bulletItem}>{ach.text}</li>
                ))}
              </ul>
            )}

            {/* Custom Sections */}
            {section.type === 'custom' && Array.isArray(section.items) && (
              section.isBullets ? (
                <ul style={styles.bulletList}>
                  {section.items.map((it) => (
                    <li key={it.id} style={styles.bulletItem}>{it.text}</li>
                  ))}
                </ul>
              ) : (
                <div>
                  {section.items.map((it) => (
                    <p key={it.id} style={styles.paragraph}>{it.text}</p>
                  ))}
                </div>
              )
            )}
          </section>
        );
      })}
    </main>
  );
}
