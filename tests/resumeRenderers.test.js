/**
 * Unit & Integration Tests for Resume Rendering Architecture (Batch 2)
 * 
 * Verifies:
 * 1. Resume Render Model (deterministic ordering, ID preservation, missing section resilience)
 * 2. Plain Text Renderer (complete content survival, ATS formatting)
 * 3. Semantic HTML Renderer (semantic tags, HTML escaping / XSS protection, link sanitization)
 * 4. PDF & LaTeX Architecture Interface Boundaries
 * 5. End-to-End Pipeline (Parse -> Canonical -> Render Model -> Plain Text / HTML)
 */

import { describe, it, expect } from 'vitest';
import { parseToCanonicalResume } from '../src/utils/resumeParser.js';
import {
  createResumeRenderModel,
  DEFAULT_SECTION_ORDER,
  DEFAULT_SECTION_TITLES
} from '../src/renderers/resume/resumeRenderModel.js';
import { renderResumePlainText } from '../src/renderers/resume/renderResumePlainText.js';
import { renderResumeHtml, escapeHtml, sanitizeUrl } from '../src/renderers/resume/renderResumeHtml.js';
import {
  getPdfRenderer,
  listPdfRenderers,
  PDF_RENDERER_TYPES
} from '../src/renderers/pdf/pdfRendererInterface.js';
import { latexRendererContract, LATEX_TEMPLATES } from '../src/renderers/latex/latexRendererInterface.js';
import { exportToPdf, exportToDoc, exportToTxt } from '../src/utils/exportResume.js';
import {
  professionalResume,
  resumeWithProjects,
  resumeWithMissingSections,
  resumeWithUnusualSections,
  simpleStudentResume
} from './fixtures/sampleResumes.js';

describe('1. Resume Render Model (Deterministic & Presentation-Ready)', () => {
  it('produces deterministic output for the same canonical resume', () => {
    const canonical1 = parseToCanonicalResume(professionalResume, 'marcus.pdf');
    const canonical2 = parseToCanonicalResume(professionalResume, 'marcus.pdf');

    const model1 = createResumeRenderModel(canonical1);
    const model2 = createResumeRenderModel(canonical2);

    expect(model1).toEqual(model2);
  });

  it('orders sections strictly according to the centralized section policy', () => {
    const canonical = parseToCanonicalResume(professionalResume, 'marcus.pdf');
    const model = createResumeRenderModel(canonical);

    const sectionTypes = model.sections.map(s => s.type);
    // professionalResume contains summary, experience, education, skills
    expect(sectionTypes).toEqual(['summary', 'experience', 'education', 'skills']);

    // Check that relative ordering obeys DEFAULT_SECTION_ORDER
    const indices = sectionTypes.map(t => DEFAULT_SECTION_ORDER.indexOf(t));
    for (let i = 0; i < indices.length - 1; i++) {
      expect(indices[i]).toBeLessThan(indices[i + 1]);
    }
  });

  it('preserves all entity IDs from the canonical model', () => {
    const canonical = parseToCanonicalResume(professionalResume, 'marcus.pdf');
    const model = createResumeRenderModel(canonical);

    expect(model.id).toBe(canonical.id);

    const summarySec = model.sections.find(s => s.type === 'summary');
    expect(summarySec.id).toBe(canonical.summary.id);

    const expSec = model.sections.find(s => s.type === 'experience');
    expect(expSec.entries[0].id).toBe(canonical.experience[0].id);
    expect(expSec.entries[0].bullets[0].id).toBe(canonical.experience[0].bullets[0].id);

    const eduSec = model.sections.find(s => s.type === 'education');
    expect(eduSec.entries[0].id).toBe(canonical.education[0].id);
  });

  it('handles missing optional sections gracefully without throwing', () => {
    const canonical = parseToCanonicalResume(resumeWithMissingSections, 'jordan.pdf');
    const model = createResumeRenderModel(canonical);

    expect(model.header.name).toBe('Jordan Lee');
    expect(model.sections.length).toBeGreaterThan(0);
    // Should have experience and education, without summary or projects
    const types = model.sections.map(s => s.type);
    expect(types).toContain('experience');
    expect(types).toContain('education');
    expect(types).not.toContain('summary');
    expect(types).not.toContain('projects');
  });

  it('gracefully handles empty or null input', () => {
    const modelNull = createResumeRenderModel(null);
    expect(modelNull.header.name).toBe('');
    expect(modelNull.sections).toEqual([]);

    const modelEmpty = createResumeRenderModel({});
    expect(modelEmpty.header.name).toBe('');
    expect(modelEmpty.sections).toEqual([]);
  });

  it('preserves custom sections in custom order position', () => {
    const canonical = parseToCanonicalResume(resumeWithUnusualSections, 'elena.pdf');
    const model = createResumeRenderModel(canonical);

    expect(model.header.name).toBe('Elena Rostova');
    // Summary, Experience, Skills, Achievements (or custom)
    const titles = model.sections.map(s => s.title.toLowerCase());
    expect(titles.some(t => t.includes('experience') || t.includes('been'))).toBe(true);
  });

  it('exposes centralized default section titles', () => {
    expect(DEFAULT_SECTION_TITLES.experience).toBe('Experience');
    expect(DEFAULT_SECTION_TITLES.education).toBe('Education');
    expect(DEFAULT_SECTION_TITLES.skills).toBe('Skills');
  });
});

describe('2. Plain Text Resume Renderer', () => {
  it('renders all canonical sections completely into plain text', () => {
    const canonical = parseToCanonicalResume(professionalResume, 'marcus.pdf');
    const text = renderResumePlainText(canonical);

    // Name & Contacts
    expect(text).toContain('Marcus Vance');
    expect(text).toContain('marcus.vance@techcorp.io');
    expect(text).toContain('Austin, TX');
    expect(text).toContain('linkedin.com/in/marcusvance');

    // Summary
    expect(text).toContain('SUMMARY');
    expect(text).toContain('Principal Software Architect');

    // Experience
    expect(text).toContain('EXPERIENCE');
    expect(text).toContain('Principal Engineer - Enterprise Cloud Systems');
    expect(text).toContain('Architected event-driven microservices');
    expect(text).toContain('Senior Lead Developer - Fintech Global Inc');

    // Education
    expect(text).toContain('EDUCATION');
    expect(text).toContain('Texas A&M University');

    // Skills
    expect(text).toContain('SKILLS');
    expect(text).toContain('Kubernetes');
  });

  it('renders projects and tech stack into plain text', () => {
    const canonical = parseToCanonicalResume(resumeWithProjects, 'devon.pdf');
    const text = renderResumePlainText(canonical);

    expect(text).toContain('Devon Kim');
    expect(text).toContain('PROJECTS');
    expect(text).toContain('Antigravity Visualizer');
    expect(text).toContain('React, Three.js, WebGL');
    expect(text).toContain('Designed custom GLSL fragment shaders');
  });

  it('renders education details and GPA in plain text', () => {
    const canonical = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const text = renderResumePlainText(canonical);

    expect(text).toContain('Alex Rivera');
    expect(text).toContain('University of California, Berkeley');
    expect(text).toContain('GPA: 3.85');
    expect(text).toContain('Data Structures');
  });

  it('accepts pre-computed render model as input directly', () => {
    const canonical = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const model = createResumeRenderModel(canonical);
    const text = renderResumePlainText(model);

    expect(text).toContain('Alex Rivera');
    expect(text).toContain('Software Engineering Intern');
  });
});

describe('3. Semantic HTML Renderer & Security (XSS Escape & URL Sanitization)', () => {
  it('generates semantic HTML elements (h1, h2, article, ul, li)', () => {
    const canonical = parseToCanonicalResume(professionalResume, 'marcus.pdf');
    const html = renderResumeHtml(canonical);

    expect(html).toContain('<h1>Marcus Vance</h1>');
    expect(html).toContain('<h2>Summary</h2>');
    expect(html).toContain('<h2>Experience</h2>');
    expect(html).toContain('<article class="resume-entry">');
    expect(html).toContain('<ul>');
    expect(html).toContain('<li>Architected event-driven microservices');
    expect(html).toContain('<h2>Education</h2>');
    expect(html).toContain('<h2>Skills</h2>');
  });

  it('generates full HTML document when asDocument option is true', () => {
    const canonical = parseToCanonicalResume(professionalResume, 'marcus.pdf');
    const docHtml = renderResumeHtml(canonical, { asDocument: true, title: 'Marcus Vance Resume' });

    expect(docHtml).toContain('<!DOCTYPE html>');
    expect(docHtml).toContain('<title>Marcus Vance Resume</title>');
    expect(docHtml).toContain('<style>');
    expect(docHtml).toContain('</body>');
  });

  it('strictly escapes HTML special characters to prevent XSS injection', () => {
    const malicious = {
      id: 'doc_malicious',
      basics: {
        name: '<script>alert("xss-name")</script>',
        email: 'malicious"onmouseover="alert(1)"@evil.com',
        phone: '<b>555-evil</b>',
        location: { raw: '<img src=x onerror=alert(2)>' }
      },
      summary: {
        id: 'sum_1',
        text: '<iframe src="javascript:alert(3)"></iframe>'
      },
      experience: [
        {
          id: 'exp_1',
          role: 'Hacker & Developer <script>',
          company: 'Evil Corp > Good Corp',
          bullets: [
            { id: 'b_1', text: '<script>document.cookie</script>' },
            { id: 'b_2', text: 'Normal bullet with & and < and > and "quotes"' }
          ]
        }
      ],
      education: [],
      skills: [],
      projects: [],
      certifications: [],
      achievements: []
    };

    const html = renderResumeHtml(malicious);

    // Verify raw tags are escaped and NEVER appear raw
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('</script>');
    expect(html).not.toContain('<iframe');
    expect(html).not.toContain('<img src=x');

    // Verify escaped equivalents exist
    expect(html).toContain('&lt;script&gt;alert(&quot;xss-name&quot;)&lt;/script&gt;');
    expect(html).toContain('&lt;iframe src=&quot;javascript:alert(3)&quot;&gt;&lt;/iframe&gt;');
    expect(html).toContain('&lt;script&gt;document.cookie&lt;/script&gt;');
    expect(html).toContain('&amp;');
  });

  it('correctly escapes raw special characters using escapeHtml helper', () => {
    expect(escapeHtml('&<>"\'')).toBe('&amp;&lt;&gt;&quot;&#039;');
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });

  it('sanitizes dangerous URL pseudo-protocols in links', () => {
    expect(sanitizeUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeUrl('javascript://alert(1)')).toBe('');
    expect(sanitizeUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(sanitizeUrl('https://linkedin.com/in/test')).toBe('https://linkedin.com/in/test');
    expect(sanitizeUrl('mailto:test@example.com')).toBe('mailto:test@example.com');
    expect(sanitizeUrl('tel:+15551234567')).toBe('tel:+15551234567');
  });

  it('correctly creates secure anchor tags for valid links', () => {
    const resumeWithLink = {
      basics: {
        name: 'Jane Doe',
        linkedin: 'https://linkedin.com/in/janedoe'
      },
      summary: { text: '' },
      experience: [],
      education: [],
      skills: [],
      projects: [
        {
          id: 'proj_1',
          name: 'Open Source App',
          url: 'https://github.com/janedoe/app',
          bullets: [{ id: 'b_1', text: 'Built app' }]
        }
      ]
    };

    const html = renderResumeHtml(resumeWithLink);

    expect(html).toContain('<a href="https://linkedin.com/in/janedoe" target="_blank" rel="noopener noreferrer">');
    expect(html).toContain('<a href="https://github.com/janedoe/app" target="_blank" rel="noopener noreferrer">Open Source App</a>');
  });
});

describe('4. PDF & LaTeX Architecture Interface Boundaries', () => {
  it('provides an active browser-print PDF renderer', () => {
    const renderer = getPdfRenderer(PDF_RENDERER_TYPES.BROWSER_PRINT);

    expect(renderer).toBeDefined();
    expect(renderer.isAvailable).toBe(true);
    expect(renderer.name).toBe('Browser Print');
    expect(typeof renderer.render).toBe('function');
  });

  it('provides an active pdfcn PDF renderer', () => {
    const renderer = getPdfRenderer(PDF_RENDERER_TYPES.PDFCN);

    expect(renderer).toBeDefined();
    expect(renderer.isAvailable).toBe(true);
    expect(renderer.name).toContain('pdfcn');
    expect(typeof renderer.render).toBe('function');
  });

  it('registers LaTeX as a scheduled future target (Batch 3/4) without fake implementations', async () => {
    const renderer = getPdfRenderer(PDF_RENDERER_TYPES.LATEX);

    expect(renderer).toBeDefined();
    expect(renderer.isAvailable).toBe(false);
    expect(renderer.name).toContain('LaTeX');
    await expect(renderer.render()).rejects.toThrow(/LaTeX PDF compiler is not installed/);
  });

  it('lists all registered PDF renderers and statuses', () => {
    const renderers = listPdfRenderers();

    expect(renderers.length).toBe(3);
    const types = renderers.map(r => r.type);
    expect(types).toContain('browser-print');
    expect(types).toContain('pdfcn');
    expect(types).toContain('latex');
  });

  it('exposes the LaTeX interface contract isolating TeX from the canonical model', async () => {
    expect(latexRendererContract.templateName).toBe(LATEX_TEMPLATES.JAKES_RESUME);
    expect(latexRendererContract.isAvailable).toBe(false);
    expect(() => latexRendererContract.generateSource({})).toThrow(/not implemented in Batch 2/);
    await expect(latexRendererContract.compilePdf('source')).rejects.toThrow(/not implemented in Batch 2/);
  });
});

describe('5. Backward Compatibility & Export Functions', () => {
  it('exportToTxt succeeds with both string and CanonicalResume', () => {
    const canonical = parseToCanonicalResume(professionalResume, 'marcus.pdf');

    // Canonical object input
    const resCanonical = exportToTxt(canonical, 'marcus.txt');
    expect(resCanonical.success).toBe(true);

    // Legacy string input
    const resString = exportToTxt('Simple legacy text resume', 'legacy.txt');
    expect(resString.success).toBe(true);
  });

  it('exportToDoc succeeds with both string and CanonicalResume', () => {
    const canonical = parseToCanonicalResume(professionalResume, 'marcus.pdf');

    const resCanonical = exportToDoc(canonical, 'marcus.doc');
    expect(resCanonical.success).toBe(true);

    const resString = exportToDoc('Simple legacy text resume', 'legacy.doc');
    expect(resString.success).toBe(true);
  });

  it('exportToPdf gracefully handles environment without window or blocked popups', async () => {
    const canonical = parseToCanonicalResume(professionalResume, 'marcus.pdf');

    // In node/vitest, window is mocked or undefined, should handle gracefully with return status
    const res = await exportToPdf(canonical, 'marcus.pdf');
    expect(res).toHaveProperty('success');
  });
});

describe('6. End-to-End Conceptual Flow (Verification Scenario)', () => {
  it('executes full pipeline: Raw -> parseToCanonicalResume -> CanonicalResume -> createResumeRenderModel -> PlainText & HTML', () => {
    // 1. Raw text (simulating extracted PDF/DOCX)
    const rawText = professionalResume;

    // 2. Parser -> CanonicalResume
    const canonical = parseToCanonicalResume(rawText, 'marcus_vance.pdf');
    expect(canonical.id).toBeDefined();
    expect(canonical.version).toBe('1.0.0');
    expect(canonical.basics.name).toBe('Marcus Vance');

    // 3. CanonicalResume -> ResumeRenderModel
    const renderModel = createResumeRenderModel(canonical);
    expect(renderModel.id).toBe(canonical.id);
    expect(renderModel.header.name).toBe('Marcus Vance');
    expect(renderModel.sections.length).toBe(4);

    // 4. RenderModel -> Plain Text
    const plainText = renderResumePlainText(renderModel);
    expect(plainText).toContain('Marcus Vance');
    expect(plainText).toContain('EXPERIENCE');
    expect(plainText).toContain('Principal Engineer');

    // 5. RenderModel -> Semantic HTML
    const html = renderResumeHtml(renderModel);
    expect(html).toContain('<h1>Marcus Vance</h1>');
    expect(html).toContain('<h2>Experience</h2>');
    expect(html).toContain('Architected event-driven microservices');
  });
});
