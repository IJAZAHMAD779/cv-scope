/**
 * Jake's Resume ATS PDF Document Layout
 * 
 * Jake-inspired, single-column ATS layout renderer.
 * Formats the parsed Jake LaTeX AST into a clean vector PDF document structure
 * with 0.5 in margins, serif typography, underlined section headers, and tabular subheading rows.
 * Note: Uses a standard system serif font stack ('Times New Roman', Times, Georgia, serif)
 * for reliable client-side rendering.
 */

/**
 * Styles for the Jake-structured ATS PDF layout.
 */
const jakeAtsStyles = {
  document: {
    fontFamily: '"Times New Roman", Times, Georgia, serif',
    color: '#000000',
    backgroundColor: '#ffffff',
    lineHeight: 1.35,
    fontSize: '9.5pt',
    padding: '0',
    width: '100%'
  },
  header: {
    textAlign: 'center',
    marginBottom: '10px'
  },
  name: {
    fontSize: '20pt',
    fontWeight: '700',
    letterSpacing: '0.04em',
    color: '#000000',
    marginBottom: '3px'
  },

  contactLine: {
    fontSize: '8.5pt',
    color: '#111111',
    display: 'flex',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: '6px'
  },
  section: {
    marginTop: '10px',
    marginBottom: '4px',
    pageBreakInside: 'avoid',
    breakInside: 'avoid'
  },
  sectionHeader: {
    fontSize: '11pt',
    fontWeight: '700',
    letterSpacing: '0.05em',
    textTransform: 'uppercase',
    borderBottom: '1px solid #000000',
    paddingBottom: '2px',
    marginBottom: '6px',
    color: '#000000'
  },
  entryRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    fontSize: '9.5pt',
    lineHeight: 1.3
  },
  roleTitle: {
    fontWeight: '700',
    color: '#000000'
  },
  dateText: {
    fontWeight: '400',
    color: '#000000',
    textAlign: 'right'
  },
  subtitle: {
    fontStyle: 'italic',
    fontSize: '9pt',
    color: '#222222'
  },
  locationText: {
    fontStyle: 'italic',
    fontSize: '9pt',
    color: '#222222',
    textAlign: 'right'
  },
  bulletsList: {
    margin: '3px 0 6px 0',
    padding: '0'
  },
  bulletItem: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '6px',
    fontSize: '9pt',
    lineHeight: 1.35,
    marginBottom: '2px'
  },
  bulletSymbol: {
    fontWeight: '700',
    color: '#000000',
    flexShrink: 0
  },
  skillRow: {
    fontSize: '9pt',
    lineHeight: 1.4,
    marginBottom: '3px'
  },
  paragraphText: {
    fontSize: '9pt',
    lineHeight: 1.4,
    color: '#111111',
    margin: '2px 0 6px 0'
  }
};

/**
 * JSX Component that renders the parsed Jake's Resume AST into styled DOM nodes for takumi-pdf.
 */
export default function JakeAtsPdfDocument({ ast }) {
  if (!ast) return null;

  return (
    <div style={jakeAtsStyles.document} id="jake-latex-ats-document">
      {/* Header */}
      <div style={jakeAtsStyles.header}>
        <div style={jakeAtsStyles.name}>{ast.name}</div>
        {ast.contactItems.length > 0 && (
          <div style={jakeAtsStyles.contactLine}>
            {ast.contactItems.map((item, idx) => (
              <span key={idx}>
                {idx > 0 && <span style={{ margin: '0 4px', color: '#666' }}>|</span>}
                <span>{item.text}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Sections */}
      {ast.sections.map((section, sIdx) => (
        <div key={sIdx} style={jakeAtsStyles.section}>
          <div style={jakeAtsStyles.sectionHeader}>{section.title}</div>

          {section.entries.map((entry, eIdx) => {
            if (entry.type === 'subheading') {
              return (
                <div key={eIdx} style={{ marginBottom: '6px' }}>
                  {/* Top Line: Role (left) + Dates (right) */}
                  <div style={jakeAtsStyles.entryRow}>
                    <span style={jakeAtsStyles.roleTitle}>{entry.role}</span>
                    <span style={jakeAtsStyles.dateText}>{entry.dates}</span>
                  </div>
                  {/* Bottom Line: Company (left) + Location (right) */}
                  <div style={jakeAtsStyles.entryRow}>
                    <span style={jakeAtsStyles.subtitle}>{entry.company}</span>
                    <span style={jakeAtsStyles.locationText}>{entry.location}</span>
                  </div>
                  {/* Bullets */}
                  {entry.bullets && entry.bullets.length > 0 && (
                    <div style={jakeAtsStyles.bulletsList}>
                      {entry.bullets.map((b, bIdx) => (
                        <div key={bIdx} style={jakeAtsStyles.bulletItem}>
                          <span style={jakeAtsStyles.bulletSymbol}>•</span>
                          <span>{b}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            }

            if (entry.type === 'project') {
              return (
                <div key={eIdx} style={{ marginBottom: '6px' }}>
                  <div style={jakeAtsStyles.entryRow}>
                    <span>
                      <strong style={{ fontWeight: '700' }}>{entry.title}</strong>
                      {entry.technologies && (
                        <span style={{ fontStyle: 'italic', marginLeft: '6px' }}>
                          | {entry.technologies}
                        </span>
                      )}
                    </span>
                    <span style={jakeAtsStyles.dateText}>{entry.dates}</span>
                  </div>
                  {entry.bullets && entry.bullets.length > 0 && (
                    <div style={jakeAtsStyles.bulletsList}>
                      {entry.bullets.map((b, bIdx) => (
                        <div key={bIdx} style={jakeAtsStyles.bulletItem}>
                          <span style={jakeAtsStyles.bulletSymbol}>•</span>
                          <span>{b}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            }

            if (entry.type === 'skills') {
              return (
                <div key={eIdx} style={{ margin: '2px 0 6px 0' }}>
                  {entry.groups.map((g, gIdx) => (
                    <div key={gIdx} style={jakeAtsStyles.skillRow}>
                      <strong style={{ fontWeight: '700' }}>{g.category}: </strong>
                      <span>{g.items}</span>
                    </div>
                  ))}
                </div>
              );
            }

            if (entry.type === 'bullets') {
              return (
                <div key={eIdx} style={jakeAtsStyles.bulletsList}>
                  {entry.bullets.map((b, bIdx) => (
                    <div key={bIdx} style={jakeAtsStyles.bulletItem}>
                      <span style={jakeAtsStyles.bulletSymbol}>•</span>
                      <span>{b}</span>
                    </div>
                  ))}
                </div>
              );
            }

            if (entry.type === 'paragraph') {
              return (
                <div key={eIdx} style={jakeAtsStyles.paragraphText}>
                  {entry.text}
                </div>
              );
            }

            return null;
          })}
        </div>
      ))}
    </div>
  );
}
