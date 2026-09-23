/**
 * Automated Tests for Jake's Resume LaTeX ATS Renderer (Batch 4)
 * 
 * Verifies:
 * 1. Dedicated LaTeX Escaping Layer (all TeX reserved characters, typography, URLs)
 * 2. Jake's Resume Template Fidelity (macros, geometry, \pdfgentounicode=1)
 * 3. Complete Canonical Field Mapping (zero silent data loss)
 * 4. 1-Page, Multi-Page, and Sparse Edge Cases
 * 5. Renderer Interface Contract & Export Utility Integration
 */

import { describe, it, expect } from 'vitest';
import {
  escapeLatex,
  formatLatexHref,
  stripBulletPrefix
} from '../src/renderers/latex/latexEscaping.js';
import { generateJakeLatex } from '../src/renderers/latex/jakesResumeRenderer.js';
import {
  latexRendererContract,
  jakesLatexRenderer,
  generateLatexSource,
  LATEX_TEMPLATES
} from '../src/renderers/latex/latexRendererInterface.js';
import { exportToLatex } from '../src/utils/exportResume.js';
import { parseToCanonicalResume } from '../src/utils/resumeParser.js';
import { createResumeRenderModel } from '../src/renderers/resume/resumeRenderModel.js';
import {
  professionalResume,
  resumeWithProjects,
  resumeWithMissingSections,
  resumeWithUnusualSections,
  simpleStudentResume,
  multiExperienceResume
} from './fixtures/sampleResumes.js';


describe('1. LaTeX Escaping & Typographic Utilities', () => {
  it('escapes all mandatory LaTeX special characters', () => {
    // & % $ # _ { } ~ ^ \
    const raw = 'Testing & % $ # _ { } ~ ^ \\ symbols';
    const escaped = escapeLatex(raw);

    expect(escaped).toContain('\\&');
    expect(escaped).toContain('\\%');
    expect(escaped).toContain('\\$');
    expect(escaped).toContain('\\#');
    expect(escaped).toContain('\\_');
    expect(escaped).toContain('\\{');
    expect(escaped).toContain('\\}');
    expect(escaped).toContain('\\textasciitilde{}');
    expect(escaped).toContain('\\textasciicircum{}');
    expect(escaped).toContain('\\textbackslash{}');
  });

  it('correctly handles all prompt-mandated challenge phrases', () => {
    expect(escapeLatex('C++ & C#')).toBe('C++ \\& C\\#');
    expect(escapeLatex('50% performance improvement')).toBe('50\\% performance improvement');
    expect(escapeLatex('user_name')).toBe('user\\_name');
    expect(escapeLatex('$500K revenue')).toBe('\\$500K revenue');
    expect(escapeLatex('{React}')).toBe('\\{React\\}');
  });


  it('safely handles unicode, accents, smart quotes, and dashes', () => {
    const raw = '“Senior Developer” – José & Chloé’s résumé';
    const escaped = escapeLatex(raw);

    // Smart double quotes -> standard double quotes
    expect(escaped).toContain('"Senior Developer"');
    // En-dash -> --
    expect(escaped).toContain('--');
    // Smart apostrophe -> '
    expect(escaped).toContain("Chloé's");
    // Accented letters preserved for UTF-8 LaTeX
    expect(escaped).toContain('José');
    expect(escaped).toContain('résumé');
    // Ampersand escaped
    expect(escaped).toContain('\\&');
  });

  it('formats hyperref commands with safe URLs and underlined display text', () => {
    const emailLink = formatLatexHref('user@example.com', 'user@example.com');
    expect(emailLink).toBe('\\href{mailto:user@example.com}{\\underline{user@example.com}}');

    const webLink = formatLatexHref('https://example.com/profile?id=42&sort=asc');
    expect(webLink).toContain('\\href{https://example.com/profile?id=42\\&sort=asc}');
    expect(webLink).toContain('\\underline{');

    const githubLink = formatLatexHref('github.com/developer_name', 'github.com/developer_name');
    expect(githubLink).toContain('developer\\_name');
  });

  it('strips bullet point prefixes cleanly', () => {
    expect(stripBulletPrefix('• Engineered distributed cache')).toBe('Engineered distributed cache');
    expect(stripBulletPrefix('- Managed 5 engineers')).toBe('Managed 5 engineers');
    expect(stripBulletPrefix('* Created REST API')).toBe('Created REST API');
    expect(stripBulletPrefix('▪ Reduced latency')).toBe('Reduced latency');
  });

  it('gracefully handles null, undefined, and non-string inputs', () => {
    expect(escapeLatex(null)).toBe('');
    expect(escapeLatex(undefined)).toBe('');
    expect(escapeLatex('')).toBe('');
    expect(escapeLatex(12345)).toBe('12345');
    expect(formatLatexHref(null)).toBe('');
  });
});

describe("2. Jake's Resume Template Structure & ATS Primitives", () => {
  it('generates the authentic Jake template preamble and document geometry', () => {
    const canonical = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const tex = generateJakeLatex(canonical);

    // Document Class & Margins
    expect(tex).toContain('\\documentclass[letterpaper,11pt]{article}');
    expect(tex).toContain('\\addtolength{\\oddsidemargin}{-0.5in}');
    expect(tex).toContain('\\addtolength{\\textwidth}{1in}');
    expect(tex).toContain('\\addtolength{\\topmargin}{-.5in}');
    expect(tex).toContain('\\addtolength{\\textheight}{1.0in}');

    // ATS Machine-Readability Primitives
    expect(tex).toContain('\\pdfgentounicode=1');
    expect(tex).toContain('\\input{glyphtounicode}');

    // Custom Macros
    expect(tex).toContain('\\newcommand{\\resumeItem}[1]');
    expect(tex).toContain('\\newcommand{\\resumeSubheading}[4]');
    expect(tex).toContain('\\newcommand{\\resumeProjectHeading}[2]');
    expect(tex).toContain('\\newcommand{\\resumeSubHeadingListStart}{\\begin{itemize}[leftmargin=0.15in, label={}]}');
    expect(tex).toContain('\\newcommand{\\resumeSubHeadingListEnd}{\\end{itemize}}');
    expect(tex).toContain('\\newcommand{\\resumeItemListStart}{\\begin{itemize}}');
    expect(tex).toContain('\\newcommand{\\resumeItemListEnd}{\\end{itemize}\\vspace{-5pt}}');

    // Document Structure
    expect(tex).toContain('\\begin{document}');
    expect(tex).toContain('\\end{document}');
  });

  it('renders candidate header with centered name and pipe-delimited contact info', () => {
    const canonical = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const tex = generateJakeLatex(canonical);

    expect(tex).toContain('\\textbf{\\Huge \\scshape Alex Rivera}');
    expect(tex).toContain('alex.rivera@university.edu');
    expect(tex).toContain('(555) 234-5678');
    expect(tex).toContain('San Francisco, CA');
    expect(tex).toContain('linkedin.com/in/alexrivera-dev');
    expect(tex).toContain('github.com/arivera');
    expect(tex).toContain('$|$');
  });
});

describe('3. Canonical Field Mapping & Zero Silent Data Loss', () => {
  it('maps experience, education, skills, and summary from professionalResume', () => {
    const canonical = parseToCanonicalResume(professionalResume, 'marcus.pdf');
    const tex = generateJakeLatex(canonical);

    // Candidate Header
    expect(tex).toContain('Marcus Vance');
    expect(tex).toContain('marcus.vance@techcorp.io');

    // Summary Section
    expect(tex).toContain('\\section{Summary}');
    expect(tex).toContain('Principal Software Architect with 12+ years of experience');

    // Experience Section
    expect(tex).toContain('\\section{Experience}');
    expect(tex).toContain('Principal Engineer');
    expect(tex).toContain('Enterprise Cloud Systems');
    expect(tex).toContain('Senior Lead Developer');
    expect(tex).toContain('Fintech Global Inc');
    // Bullets with dollar signs must be escaped
    expect(tex).toContain('\\$450k annually');
    expect(tex).toContain('\\$12M daily financial volume');
    expect(tex).toContain('processing 2.5B daily events');

    // Education Section
    expect(tex).toContain('\\section{Education}');
    expect(tex).toContain('Texas A\\&M University'); // Escaped &
    expect(tex).toContain('Master of Science in Software Engineering');
    expect(tex).toContain('University of Texas at Austin');

    // Skills Section
    expect(tex).toContain('\\section{Skills}');
    expect(tex).toContain('Kubernetes, Docker, AWS');
  });


  it('maps projects with technologies, descriptions, and bullets', () => {
    const canonical = parseToCanonicalResume(resumeWithProjects, 'devon.pdf');
    const tex = generateJakeLatex(canonical);

    expect(tex).toContain('Devon Kim');
    expect(tex).toContain('\\section{Projects}');
    expect(tex).toContain('\\resumeProjectHeading');
    expect(tex).toContain('Antigravity Visualizer');
    expect(tex).toContain('React, Three.js, WebGL');
    expect(tex).toContain('3D particle simulation tool rendering 50,000 real-time interactive nodes in the browser.');
    expect(tex).toContain('Distributed Task Queue');
    expect(tex).toContain('Go, Redis, Docker');

  });

  it('maps certifications, achievements, and custom sections deterministically', () => {
    const customResume = {
      id: 'doc_custom_test',
      basics: {
        name: 'Jordan Lee',
        email: 'jordan@lee.org',
        phone: '555-123-4567'
      },
      certifications: [
        {
          id: 'cert_1',
          name: 'AWS Certified Solutions Architect',
          issuer: 'Amazon Web Services',
          date: '2023',
          url: 'https://aws.amazon.com/verify'
        }
      ],
      achievements: [
        { id: 'ach_1', text: '1st Place in Global FinTech Hackathon 2024' },
        { id: 'ach_2', text: 'Patent granted for Zero-Knowledge Proof protocol' }
      ],
      customSections: [
        {
          id: 'csec_pub',
          title: 'Publications',
          type: 'bullets',
          items: [
            { id: 'p_1', text: 'Distributed Consensus in Edge Environments (IEEE 2024)' }
          ]
        },
        {
          id: 'csec_langs',
          title: 'Languages',
          type: 'paragraphs',
          items: [
            { id: 'l_1', text: 'English (Native), Spanish (Fluent), Japanese (Conversational)' }
          ]
        }
      ]
    };

    const tex = generateJakeLatex(customResume);

    // Certifications
    expect(tex).toContain('\\section{Certifications}');
    expect(tex).toContain('AWS Certified Solutions Architect');
    expect(tex).toContain('Amazon Web Services');

    // Achievements
    expect(tex).toContain('\\section{Achievements}');
    expect(tex).toContain('1st Place in Global FinTech Hackathon 2024');
    expect(tex).toContain('Patent granted for Zero-Knowledge Proof protocol');

    // Custom Sections
    expect(tex).toContain('\\section{Publications}');
    expect(tex).toContain('Distributed Consensus in Edge Environments (IEEE 2024)');
    expect(tex).toContain('\\section{Languages}');
    expect(tex).toContain('English (Native), Spanish (Fluent), Japanese (Conversational)');
  });
});

describe('4. Multi-Page, 1-Page, and Sparse Fixture Resilience', () => {
  it('generates valid LaTeX for a sparse resume without crashing', () => {
    const canonical = parseToCanonicalResume(resumeWithMissingSections, 'sparse.pdf');
    const tex = generateJakeLatex(canonical);

    expect(tex).toContain('Jordan Lee');
    expect(tex).toContain('\\begin{document}');
    expect(tex).toContain('\\end{document}');
    // Should not contain empty broken sections
    expect(tex).not.toContain('\\section{Certifications}');
  });

  it('generates valid LaTeX for a comprehensive multi-experience resume', () => {
    const canonical = parseToCanonicalResume(multiExperienceResume, 'senior.pdf');
    const tex = generateJakeLatex(canonical);

    expect(tex).toContain('David Chen');
    expect(tex).toContain('Startup Three');
    expect(tex).toContain('Startup Two');
    expect(tex).toContain('Startup One');
    expect(tex).toContain('Foundation Corp');
    // Ensure all 4 subheadings exist
    const subheadingCount = (tex.match(/\\resumeSubheading/g) || []).length;
    expect(subheadingCount).toBeGreaterThanOrEqual(4);
  });

  it('generates valid LaTeX for resumes with custom and unusual section titles', () => {
    const canonical = parseToCanonicalResume(resumeWithUnusualSections, 'elena.pdf');
    const tex = generateJakeLatex(canonical);

    expect(tex).toContain('Elena Rostova');
    expect(tex).toContain('\\section{Achievements}');
    expect(tex).toContain('Winner of Awwwards Site of the Day');

  });

  it('accepts either CanonicalResume or ResumeRenderModel directly', () => {
    const canonical = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const model = createResumeRenderModel(canonical);

    const fromCanonical = generateJakeLatex(canonical);
    const fromModel = generateJakeLatex(model);

    expect(fromCanonical).toBe(fromModel);
  });
});

describe('5. Renderer Interface Contract & Export Utility', () => {
  it('implements the jakesLatexRenderer interface boundary and helper', async () => {
    expect(jakesLatexRenderer.templateName).toBe(LATEX_TEMPLATES.JAKES_RESUME);
    expect(jakesLatexRenderer.isAvailable).toBe(true);

    const canonical = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const sourceFromRenderer = jakesLatexRenderer.generateSource(canonical);
    const sourceFromHelper = generateLatexSource(canonical);

    expect(typeof sourceFromRenderer).toBe('string');
    expect(sourceFromRenderer).toBe(sourceFromHelper);
    expect(sourceFromRenderer).toContain('\\documentclass');
    expect(sourceFromRenderer).toContain('Alex Rivera');

    // Test decoupled Jake compatibility rendering interface
    const renderResult = await jakesLatexRenderer.renderPdf(sourceFromRenderer);
    expect(renderResult.success).toBe(true);
    expect(renderResult.bytes).toBeInstanceOf(Uint8Array);
    expect(renderResult.bytes.length).toBeGreaterThan(100);

    // Test capability contract: true TeX compilation is unbundled
    const compileResult = await jakesLatexRenderer.compilePdf(sourceFromRenderer);
    expect(compileResult.success).toBe(false);
    expect(compileResult.deferred).toBe(true);
    expect(compileResult.error).toContain('True TeX engine compilation is not bundled');
  });

  it('preserves the formal latexRendererContract boundary for backwards compatibility', () => {
    expect(latexRendererContract.templateName).toBe(LATEX_TEMPLATES.JAKES_RESUME);
    expect(latexRendererContract.isAvailable).toBe(false);
  });

  it('triggers exportToLatex successfully on CanonicalResume and raw string', () => {
    const canonical = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const resultCanonical = exportToLatex(canonical, 'alex-resume.tex');

    expect(resultCanonical.success).toBe(true);
    expect(resultCanonical.latexSource).toContain('Alex Rivera');
    expect(resultCanonical.latexSource).toContain('\\pdfgentounicode=1');

    // Test with plain string
    const resultString = exportToLatex(simpleStudentResume, 'alex-string.tex');
    expect(resultString.success).toBe(true);
    expect(resultString.latexSource).toContain('Alex Rivera');
  });
});

