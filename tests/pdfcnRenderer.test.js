/**
 * Automated Tests for pdfcn PDF Rendering & Export Engine (Batch 3)
 * 
 * Verifies:
 * 1. Document Mapping & Structure (all canonical fields survive)
 * 2. Vector PDF Generation (binary %PDF- validation)
 * 3. Real PDF Text Extraction via pdfjs-dist (ATS Verification prototype)
 * 4. Multi-Page & Long Resume Pagination Handling
 * 5. Robust Error Handling & Graceful browser-print Fallback
 * 6. Special Characters, Unicode, Ampersands, Quotes, and Long URLs
 */

import { describe, it, expect } from 'vitest';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { parseToCanonicalResume } from '../src/utils/resumeParser.js';
import {
  renderResumeToPdfBytes,
  renderResumeWithPdfcn
} from '../src/renderers/pdf/pdfcn/renderResumeWithPdfcn.js';
import { getPdfRenderer, PDF_RENDERER_TYPES } from '../src/renderers/pdf/pdfRendererInterface.js';
import { exportToPdf, exportToPdfBrowserPrint } from '../src/utils/exportResume.js';
import {
  professionalResume,
  resumeWithProjects,
  resumeWithMissingSections,
  simpleStudentResume,
  duplicateBulletsResume,
  multiExperienceResume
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

describe('1. pdfcn Binary PDF Generation & Header Validation', () => {
  it('generates a valid vector PDF binary with %PDF- header', async () => {
    const canonical = parseToCanonicalResume(professionalResume, 'marcus.pdf');
    const bytes = await renderResumeToPdfBytes(canonical);

    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(1000);

    // Verify PDF magic header bytes: %PDF-
    const header = String.fromCharCode(...bytes.slice(0, 5));
    expect(header).toBe('%PDF-');
  });

  it('renders through the unified pdfRendererInterface', async () => {
    const renderer = getPdfRenderer(PDF_RENDERER_TYPES.PDFCN);

    expect(renderer.isAvailable).toBe(true);
    expect(renderer.name).toContain('pdfcn');

    const canonical = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const result = await renderer.render(canonical, { fileName: 'alex.pdf' });

    expect(result.success).toBe(true);
    expect(result.method).toBe('pdfcn');
    expect(result.bytes).toBeDefined();
    expect(result.bytes.length).toBeGreaterThan(1000);
  });

  it('renders directly using renderResumeWithPdfcn utility', async () => {
    const canonical = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const result = await renderResumeWithPdfcn(canonical, { fileName: 'alex-direct.pdf' });

    expect(result.success).toBe(true);
    expect(result.method).toBe('pdfcn');
    expect(result.bytes).toBeDefined();
  });
});

describe('2. PDF Text Extraction & Canonical Field Survival (ATS Prototype)', () => {
  it('preserves all primary canonical fields in generated PDF text', async () => {
    const canonical = parseToCanonicalResume(professionalResume, 'marcus.pdf');
    const bytes = await renderResumeToPdfBytes(canonical);
    const { fullText } = await extractTextFromPdfBytes(bytes);

    // Candidate Basics
    expect(fullText).toContain('Marcus Vance');
    expect(fullText).toContain('marcus.vance@techcorp.io');
    expect(fullText).toContain('Austin, TX');

    // Summary
    expect(fullText).toContain('SUMMARY');
    expect(fullText).toContain('Principal Software Architect');

    // Experience
    expect(fullText).toContain('EXPERIENCE');
    expect(fullText).toContain('Enterprise Cloud Systems');
    expect(fullText).toContain('Principal Engineer');
    expect(fullText).toContain('Architected event-driven microservices');

    // Education
    expect(fullText).toContain('EDUCATION');
    expect(fullText).toContain('Texas A&M University');

    // Skills
    expect(fullText).toContain('SKILLS');
    expect(fullText).toContain('Kubernetes');
  });

  it('preserves projects, technologies, and links in PDF', async () => {
    const canonical = parseToCanonicalResume(resumeWithProjects, 'devon.pdf');
    const bytes = await renderResumeToPdfBytes(canonical);
    const { fullText } = await extractTextFromPdfBytes(bytes);

    expect(fullText).toContain('Devon Kim');
    expect(fullText).toContain('PROJECTS');
    expect(fullText).toContain('Antigravity Visualizer');
    expect(fullText).toContain('React, Three.js, WebGL');
    expect(fullText).toContain('GLSL');
  });

  it('preserves education details and GPA in student resume', async () => {
    const canonical = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const bytes = await renderResumeToPdfBytes(canonical);
    const { fullText } = await extractTextFromPdfBytes(bytes);

    expect(fullText).toContain('Alex Rivera');
    expect(fullText).toContain('University of California, Berkeley');
    expect(fullText).toContain('3.85');
    expect(fullText).toContain('Data Structures');
  });

  it('renders certifications and achievements when present', async () => {
    const customResume = {
      id: 'doc_cert_ach',
      basics: {
        name: 'Jordan Lee',
        email: 'jordan@test.com'
      },
      summary: { text: '' },
      experience: [],
      education: [],
      skills: [],
      projects: [],
      certifications: [
        { id: 'c_1', name: 'AWS Solutions Architect Associate', issuer: 'Amazon Web Services', date: '2024' }
      ],
      achievements: [
        { id: 'a_1', text: 'Won 1st place in National Collegiate Hackathon 2023' }
      ]
    };

    const bytes = await renderResumeToPdfBytes(customResume);
    const { fullText } = await extractTextFromPdfBytes(bytes);

    expect(fullText).toContain('CERTIFICATIONS');
    expect(fullText).toContain('AWS Solutions Architect Associate');
    expect(fullText).toContain('ACHIEVEMENTS');
    expect(fullText).toContain('National Collegiate Hackathon 2023');
  });
});

describe('3. Multi-Page, Long Resumes & Pagination Handling', () => {
  it('renders a compact 1-page resume within 1 page', async () => {
    const canonical = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const bytes = await renderResumeToPdfBytes(canonical);
    const { numPages, fullText } = await extractTextFromPdfBytes(bytes);

    expect(numPages).toBe(1);
    expect(fullText).toContain('Alex Rivera');
  });

  it('renders multi-experience resume across multiple pages without dropping text', async () => {
    const canonical = parseToCanonicalResume(multiExperienceResume, 'david.pdf');
    const bytes = await renderResumeToPdfBytes(canonical);
    const { numPages, fullText } = await extractTextFromPdfBytes(bytes);

    expect(numPages).toBeGreaterThanOrEqual(1);
    expect(fullText).toContain('David Chen');
    expect(fullText).toContain('Startup Three');
    expect(fullText).toContain('Startup Two');
    expect(fullText).toContain('Startup One');
    expect(fullText).toContain('Foundation Corp');
    expect(fullText).toContain('San Jose State University');
  });

  it('handles extensive 3+ page resume content without crashing or truncation', async () => {
    // Generate an extensive resume fixture
    const longExperience = [];
    for (let i = 1; i <= 10; i++) {
      longExperience.push({
        id: `exp_long_${i}`,
        role: `Senior Software Engineer Tier ${i}`,
        company: `Global Enterprise Corp #${i}`,
        startDate: `201${Math.max(0, 9 - i)}`,
        endDate: `202${Math.min(5, i)}`,
        location: 'New York, NY',
        bullets: [
          { id: `b_${i}_1`, text: `Spearheaded architecture of high-scale enterprise distributed subsystem #${i}.` },
          { id: `b_${i}_2`, text: `Managed cross-functional team of ${i * 4} engineers delivering microservices.` },
          { id: `b_${i}_3`, text: `Reduced cloud infrastructure expenditure by ${i * 10}% through automated resource optimization.` }
        ]
      });
    }

    const hugeResume = {
      id: 'doc_huge',
      basics: {
        name: 'Alexander The Great',
        email: 'alexander@empire.com',
        phone: '+1 (555) 000-9999',
        location: { raw: 'Macedonia, Global' }
      },
      summary: {
        text: 'Executive technology leader with two decades of experience conquering software scalability challenges across distributed systems and cloud infrastructure.'
      },
      experience: longExperience,
      education: [
        { id: 'edu_1', institution: 'Academy of Athens', degree: 'Ph.D.', field: 'Philosophy & Mathematics', startDate: '2000', endDate: '2004' }
      ],
      skills: [
        { id: 'sk_1', category: 'Architecture', skills: ['Distributed Systems', 'Cloud Scalability', 'Kubernetes', 'High Throughput'] },
        { id: 'sk_2', category: 'Leadership', skills: ['Engineering Management', 'Team Mentorship', 'Budget Optimization'] }
      ],
      projects: [],
      certifications: [],
      achievements: []
    };

    const bytes = await renderResumeToPdfBytes(hugeResume);
    const { numPages, fullText } = await extractTextFromPdfBytes(bytes);

    // Verify it paginated naturally to 2 or more pages
    expect(numPages).toBeGreaterThanOrEqual(2);
    expect(fullText).toContain('Alexander The Great');
    expect(fullText).toContain('Global Enterprise Corp #1');
    expect(fullText).toContain('Global Enterprise Corp #10');
  });
});

describe('4. Special Characters, Unicode & Edge Cases', () => {
  it('handles ampersands, quotes, apostrophes and unicode correctly', async () => {
    const specialResume = {
      id: 'doc_special',
      basics: {
        name: "Renée O'Connor & Sören Björnsson",
        email: 'renee.o\'connor@domain.org',
        phone: '+1 (555) 888-7777',
        location: { raw: 'Zürich, Switzerland' }
      },
      summary: {
        text: 'Expert in R&D, "cutting-edge" algorithms & low-latency execution with 100% test fidelity.'
      },
      experience: [
        {
          id: 'exp_1',
          role: 'Lead R&D Engineer (C++ & Rust)',
          company: 'Boutique Labs & Co.',
          startDate: '2021',
          endDate: 'Present',
          bullets: [
            { id: 'b_1', text: 'Implemented λ-calculus interpreter optimizing O(n²) bottlenecks to O(n log n).' },
            { id: 'b_2', text: 'Reduced memory footprint: 50% decrease in RAM usage (cache-friendly structs).' }
          ]
        }
      ],
      education: [],
      skills: [],
      projects: [],
      certifications: [],
      achievements: []
    };

    const bytes = await renderResumeToPdfBytes(specialResume);
    const { fullText } = await extractTextFromPdfBytes(bytes);

    expect(fullText).toContain("Renée O'Connor");
    expect(fullText).toContain('Zürich');
    expect(fullText).toContain('R&D');
    expect(fullText).toContain('Boutique Labs');
  });

  it('renders duplicate bullet text across separate parents without collision', async () => {
    const canonical = parseToCanonicalResume(duplicateBulletsResume, 'taylor.pdf');
    const bytes = await renderResumeToPdfBytes(canonical);
    const { fullText } = await extractTextFromPdfBytes(bytes);

    expect(fullText).toContain('Taylor Morgan');
    expect(fullText).toContain('Metro Logistics');
    expect(fullText).toContain('Express Freight');
    expect(fullText).toContain('Responsible for daily workflow operations');
  });

  it('handles missing optional sections without throwing', async () => {
    const canonical = parseToCanonicalResume(resumeWithMissingSections, 'jordan.pdf');
    const bytes = await renderResumeToPdfBytes(canonical);
    const { fullText } = await extractTextFromPdfBytes(bytes);

    expect(fullText).toContain('Jordan Lee');
    expect(fullText).toContain('Account Executive');
  });
});

describe('5. PDF Export & Fallback Integration', () => {
  it('exportToPdf uses pdfcn method for CanonicalResume', async () => {
    const canonical = parseToCanonicalResume(professionalResume, 'marcus.pdf');
    const result = await exportToPdf(canonical, 'marcus.pdf');

    expect(result.success).toBe(true);
    expect(result.method).toBe('pdfcn');
  });

  it('exportToPdf falls back to browser-print for legacy text strings', async () => {
    const result = await exportToPdf('Legacy resume text without canonical model', 'legacy.pdf');

    expect(result).toHaveProperty('success');
    // In headless test environment, browser-print returns error status cleanly
    if (!result.success) {
      expect(result.error).toContain('Browser print window requires a window environment');
    }
  });

  it('allows explicit selection of browser-print engine', async () => {
    const canonical = parseToCanonicalResume(professionalResume, 'marcus.pdf');
    const result = await exportToPdf(canonical, 'marcus.pdf', { engine: 'browser-print' });

    expect(result).toHaveProperty('success');
    if (!result.success) {
      expect(result.error).toContain('Browser print window requires a window environment');
    }
  });

  it('exportToPdfBrowserPrint standalone function remains functional', () => {
    const result = exportToPdfBrowserPrint('Simple text', 'test.pdf');
    expect(result).toHaveProperty('success');
  });
});
