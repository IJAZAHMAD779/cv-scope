/**
 * Automated Tests for Jake LaTeX Compatibility PDF Renderer (Batch 5.1)
 * 
 * Verifies:
 * 1. Dedicated Jake Compatibility Renderer (pure .tex string input -> %PDF- binary validation)
 * 2. Real PDF Text Extraction via pdfjs-dist (ATS Verification)
 * 3. Fixture 1: Simple Student Resume (single-page, candidate fields survival)
 * 4. Fixture 2: Multi-Page Senior Resume (all positions, companies, and bullets survive)
 * 5. Fixture 3: Special-Character Challenge Resume (C++ & C#, 50%, user_name, $500K, {React})
 * 6. Error Handling & Sanitization (rejects malformed input without leaking sensitive data)
 * 7. Regression Test for Specialized Behavior (graceful degradation on unsupported/unknown LaTeX)
 * 8. Decoupled Architecture, Capability Interface, & Export Integration
 */

import fs from 'node:fs';
import path from 'node:path';
import { Buffer } from 'node:buffer';
import { describe, it, expect } from 'vitest';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { generateJakeLatex } from '../src/renderers/latex/jakesResumeRenderer.js';
import {
  renderJakeLatexToPdfBytes,
  renderJakeLatexToPdf,
  parseJakeLatex,
  unescapeLatexText
} from '../src/renderers/latex/jakeLatexPdfRenderer.js';
import { jakesLatexRenderer } from '../src/renderers/latex/latexRendererInterface.js';
import { exportToAtsPdf, exportToLatexPdf, exportToLatex } from '../src/utils/exportResume.js';
import { parseToCanonicalResume } from '../src/utils/resumeParser.js';

const SCRATCH_LATEX_DIR = path.resolve('C:/Users/lenovo/.gemini/antigravity-ide/brain/2d48411b-601d-4d9c-a12e-476c6503d265/scratch/latex_output');
import {
  simpleStudentResume,
  multiExperienceResume,
  professionalResume
} from './fixtures/sampleResumes.js';

/**
 * Helper to extract all text and page count from generated PDF bytes.
 */
async function extractTextFromPdfBytes(pdfBytes) {
  const loadingTask = pdfjsLib.getDocument({
    data: pdfBytes,
    useSystemFonts: true,
    disableFontFace: true
  });
  const doc = await loadingTask.promise;
  const pageTexts = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const text = content.items.map(it => it.str).join(' ');
    pageTexts.push(text);
  }

  return {
    numPages: doc.numPages,
    fullText: pageTexts.join('\n')
  };
}

describe('1. Jake LaTeX Compatibility PDF Renderer & Binary Generation', () => {
  it('renders supported Jake LaTeX source to a vector PDF with %PDF- header', async () => {
    const canonical = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const latexSource = generateJakeLatex(canonical);

    // Verify input is pure .tex string
    expect(typeof latexSource).toBe('string');
    expect(latexSource).toContain('\\documentclass');

    const pdfBytes = await renderJakeLatexToPdfBytes(latexSource);

    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    expect(pdfBytes.length).toBeGreaterThan(1000);

    // Verify %PDF- magic header
    const header = String.fromCharCode(...pdfBytes.slice(0, 5));
    expect(header).toBe('%PDF-');
  });

  it('rejects invalid or malformed LaTeX with clean sanitized renderer errors', async () => {
    // Missing documentclass
    await expect(renderJakeLatexToPdfBytes('Some random text without LaTeX header'))
      .rejects.toThrow(/Missing \\documentclass/);

    // Missing \begin{document}
    await expect(renderJakeLatexToPdfBytes('\\documentclass{article} No document env'))
      .rejects.toThrow(/must contain \\begin\{document\}/);

    // Safe error handling via renderJakeLatexToPdf
    const result = await renderJakeLatexToPdf('bad latex');
    expect(result.success).toBe(false);
    expect(result.error).toContain('The ATS PDF could not be generated');
  });

  it('correctly unescapes Jake LaTeX entities and unwraps unknown command wrappers', () => {
    expect(unescapeLatexText('C++ \\& C\\#')).toBe('C++ & C#');
    expect(unescapeLatexText('50\\% growth')).toBe('50% growth');
    expect(unescapeLatexText('user\\_name')).toBe('user_name');
    expect(unescapeLatexText('\\$500K revenue')).toBe('$500K revenue');
    expect(unescapeLatexText('\\{React\\}')).toBe('{React}');
    expect(unescapeLatexText('\\textbackslash{}root')).toBe('\\root');
    expect(unescapeLatexText('\\textasciitilde{}home')).toBe('~home');
    expect(unescapeLatexText('\\textasciicircum{}top')).toBe('^top');
    expect(unescapeLatexText('2022 -- 2024')).toBe('2022 – 2024');

    // Regression check: arbitrary unknown command degrades safely by unwrapping inner text
    expect(unescapeLatexText('\\customUnknownCommand{Important Text}')).toBe('Important Text');
  });

  it('parses Jake LaTeX AST without depending on CanonicalResume', () => {
    const canonical = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const latexSource = generateJakeLatex(canonical);
    const ast = parseJakeLatex(latexSource);

    expect(ast.name).toBe('Alex Rivera');
    expect(ast.contactItems.length).toBeGreaterThanOrEqual(3);
    expect(ast.sections.length).toBeGreaterThanOrEqual(3);

    const expSection = ast.sections.find(s => s.title.toLowerCase().includes('experience'));
    expect(expSection).toBeDefined();
    expect(expSection.entries.length).toBeGreaterThanOrEqual(1);
    expect(expSection.entries[0].role).toContain('Software Engineering Intern');
  });
});

describe('2. PDF Text Extraction & Fixture Validations (ATS Verification)', () => {
  it('Fixture 1: renders simple resume and preserves all canonical fields in PDF text', async () => {
    const canonical = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const latexSource = generateJakeLatex(canonical);
    const pdfBytes = await renderJakeLatexToPdfBytes(latexSource);

    if (fs.existsSync(SCRATCH_LATEX_DIR)) {
      fs.writeFileSync(path.join(SCRATCH_LATEX_DIR, '1_student_resume.pdf'), Buffer.from(pdfBytes));
    }

    const { fullText } = await extractTextFromPdfBytes(pdfBytes);

    // Header & Contact
    expect(fullText).toContain('Alex Rivera');
    expect(fullText).toContain('alex.rivera@university.edu');
    expect(fullText).toContain('(555) 234-5678');
    expect(fullText).toContain('San Francisco, CA');
    expect(fullText).toContain('linkedin.com/in/alexrivera-dev');
    expect(fullText).toContain('github.com/arivera');

    // Education
    expect(fullText).toContain('University of California, Berkeley');
    expect(fullText).toContain('Computer Science');
    expect(fullText).toContain('3.85');
    expect(fullText).toContain('Data Structures');

    // Experience
    expect(fullText).toContain('Software Engineering Intern');
    expect(fullText).toContain('Campus Tech Solutions');
    expect(fullText).toContain('Built RESTful API endpoints using Node.js and Express');

    // Skills
    expect(fullText).toContain('JavaScript');
    expect(fullText).toContain('Python');
    expect(fullText).toContain('SQL');
  });

  it('Fixture 2: renders realistic multi-page resume retaining all jobs and bullets', async () => {
    const canonical = parseToCanonicalResume(multiExperienceResume, 'david.pdf');
    const latexSource = generateJakeLatex(canonical);
    const pdfBytes = await renderJakeLatexToPdfBytes(latexSource);

    if (fs.existsSync(SCRATCH_LATEX_DIR)) {
      fs.writeFileSync(path.join(SCRATCH_LATEX_DIR, '2_senior_multi_experience.pdf'), Buffer.from(pdfBytes));
    }

    const { fullText } = await extractTextFromPdfBytes(pdfBytes);

    // Candidate Basics
    expect(fullText).toContain('David Chen');
    expect(fullText).toContain('david.chen@email.com');
    expect(fullText).toContain('San Jose, CA');

    // All 4 consecutive job entries survive
    expect(fullText).toContain('Startup Three');
    expect(fullText).toContain('Apache Flink');
    expect(fullText).toContain('Startup Two');
    expect(fullText).toContain('GraphQL gateways');
    expect(fullText).toContain('Startup One');
    expect(fullText).toContain('Cypress tests');
    expect(fullText).toContain('Foundation Corp');
    expect(fullText).toContain('Engineering Intern');

    // Education
    expect(fullText).toContain('San Jose State University');
  });

  it('Fixture 3: renders special-character resume and accurately represents symbols in PDF text', async () => {
    const specialResume = {
      id: 'doc_special_pdf_test',
      basics: {
        name: 'Special & Test Candidate_Dev',
        email: 'special_candidate@domain.com',
        phone: '+1 (555) 999-8888',
        location: { city: 'Austin', state: 'TX', raw: 'Austin, TX' },
        linkedin: 'https://linkedin.com/in/cpp_expert',
        github: 'https://github.com/dev_special'
      },
      summary: {
        id: 'sum_spec',
        text: 'Engineered high-performance services in C++ & C# delivering 50% performance improvement and $500K revenue growth. Proficient with {React} and user_name authentication tokens.'
      },
      experience: [
        {
          id: 'exp_spec_1',
          role: 'Staff Systems Architect',
          company: 'Core & Distributed Systems',
          location: 'Austin, TX',
          startDate: '2021',
          endDate: 'Present',
          isCurrent: true,
          bullets: [
            { id: 'b_1', text: 'Implemented C++ & C# microservices achieving 50% lower memory footprint' },
            { id: 'b_2', text: 'Secured user_name hashing engine protecting $500K in daily micro-transactions' },
            { id: 'b_3', text: 'Architected reusable {React} frontend widgets' }
          ]
        }
      ],
      education: [
        {
          id: 'edu_spec_1',
          institution: 'Texas A&M University',
          degree: 'BS in Computer Engineering',
          field: 'Software',
          startDate: '2017',
          endDate: '2021',
          gpa: '3.9'
        }
      ],
      skills: [
        {
          id: 'sk_spec_1',
          category: 'Core Tools',
          skills: ['C++', 'C#', 'SQL & NoSQL', 'React {v19}']
        }
      ]
    };

    const latexSource = generateJakeLatex(specialResume);

    // Verify .tex escaping first
    expect(latexSource).toContain('C++ \\& C\\#');
    expect(latexSource).toContain('50\\%');
    expect(latexSource).toContain('\\$500K');
    expect(latexSource).toContain('\\{React\\}');
    expect(latexSource).toContain('user\\_name');

    // Render to PDF
    const pdfBytes = await renderJakeLatexToPdfBytes(latexSource);
    expect(pdfBytes.length).toBeGreaterThan(1000);

    if (fs.existsSync(SCRATCH_LATEX_DIR)) {
      fs.writeFileSync(path.join(SCRATCH_LATEX_DIR, '3_special_characters_challenge.pdf'), Buffer.from(pdfBytes));
    }

    // Extract PDF text and verify unescaped characters
    const { fullText } = await extractTextFromPdfBytes(pdfBytes);

    expect(fullText).toContain('Special & Test Candidate_Dev');
    expect(fullText).toContain('C++ & C#');
    expect(fullText).toContain('50%');
    expect(fullText).toContain('$500K');
    expect(fullText).toContain('{React}');
    expect(fullText).toContain('user_name');
    expect(fullText).toContain('Texas A&M University');
  });
});

describe('3. Specialization & Graceful Degradation on Unsupported Syntax (Step 12)', () => {
  it('proves the renderer is intentionally specialized for Jake LaTeX and safely degrades unsupported commands', async () => {
    // Construct a document with supported Jake macros plus unsupported arbitrary LaTeX syntax
    const specializedDoc = `
\\documentclass[letterpaper,11pt]{article}
\\usepackage{latexsym}
\\usepackage{some_unsupported_arbitrary_package}

\\begin{document}

\\begin{center}
    \\textbf{\\Huge \\scshape Jane Doe} \\\\ \\vspace{1pt}
    \\small 555-123-4567 $|$ \\href{mailto:jane@example.com}{jane@example.com}
\\end{center}

\\section{Experience}
\\resumeSubHeadingListStart
  \\resumeSubheading
    {Lead Software Engineer}{2021 -- Present}
    {Global Systems Inc}{Seattle, WA}
    \\resumeItemListStart
      \\resumeItem{Architected core engine using \\textbf{Rust} and \\customMacro{Safe Extracted Plaintext}.}
    \\resumeItemListEnd
\\resumeSubHeadingListEnd

% Unsupported environment that should NOT crash and should NOT execute as TeX
\\begin{tikzpicture}
\\draw (0,0) -- (1,1);
\\end{tikzpicture}

\\end{document}
`;

    const pdfBytes = await renderJakeLatexToPdfBytes(specializedDoc);
    expect(pdfBytes).toBeInstanceOf(Uint8Array);

    const { fullText } = await extractTextFromPdfBytes(pdfBytes);

    // Verified supported Jake content
    expect(fullText).toContain('Jane Doe');
    expect(fullText).toContain('Lead Software Engineer');
    expect(fullText).toContain('Global Systems Inc');
    expect(fullText).toContain('Rust');

    // Verified safe degradation: \\customMacro{Safe Extracted Plaintext} unwraps to plain text
    expect(fullText).toContain('Safe Extracted Plaintext');
    // Does NOT render raw backslash command name
    expect(fullText).not.toContain('\\customMacro');
    // Does NOT crash on tikzpicture environment
    expect(fullText).not.toContain('tikzpicture');
  });
});

describe('4. Architecture Separation & Export Pipeline Integration', () => {
  it('renders via jakesLatexRenderer.renderPdf and exposes capability-based contract', async () => {
    const canonical = parseToCanonicalResume(professionalResume, 'marcus.pdf');
    const source = jakesLatexRenderer.generateSource(canonical);

    expect(typeof source).toBe('string');
    expect(source).toContain('Marcus Vance');

    // Capability flags check
    expect(jakesLatexRenderer.canGenerateSource).toBe(true);
    expect(jakesLatexRenderer.canRenderPdf).toBe(true);
    expect(jakesLatexRenderer.canCompile).toBe(false);

    // Active rendering method
    const result = await jakesLatexRenderer.renderPdf(source, { fileName: 'marcus-ats.pdf' });
    expect(result.success).toBe(true);
    expect(result.method).toBe('jake-latex');
    expect(result.bytes).toBeDefined();
    expect(result.bytes.length).toBeGreaterThan(1000);

    const { fullText } = await extractTextFromPdfBytes(result.bytes);
    expect(fullText).toContain('Marcus Vance');
    expect(fullText).toContain('Principal Software Architect');

    // Reserved future compilation interface
    const compileResult = await jakesLatexRenderer.compilePdf(source);
    expect(compileResult.success).toBe(false);
    expect(compileResult.deferred).toBe(true);
    expect(compileResult.error).toContain('True TeX engine compilation is not bundled');
  });

  it('triggers exportToAtsPdf and backward-compatible exportToLatexPdf', async () => {
    const canonical = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const resultCanonical = await exportToAtsPdf(canonical, 'alex-ats.pdf');

    expect(resultCanonical.success).toBe(true);
    expect(resultCanonical.method).toBe('jake-latex');
    expect(resultCanonical.bytes).toBeDefined();

    // From string via exportToLatexPdf alias
    const resultString = await exportToLatexPdf(simpleStudentResume, 'alex-string-ats.pdf');
    expect(resultString.success).toBe(true);
    expect(resultString.method).toBe('jake-latex');
    expect(resultString.bytes).toBeDefined();
  });

  it('preserves .tex source export independently without side effects', () => {
    const canonical = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const resultTex = exportToLatex(canonical, 'alex.tex');

    expect(resultTex.success).toBe(true);
    expect(resultTex.latexSource).toContain('\\documentclass');
    expect(resultTex.latexSource).toContain('Alex Rivera');
  });
});
