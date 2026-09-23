import { describe, it, expect } from 'vitest';
import { createEmptyCanonicalResume } from '../src/models/canonicalResume.js';
import { generateJakeLatex } from '../src/renderers/latex/jakesResumeRenderer.js';
import { renderJakeLatexToPdfBytes } from '../src/renderers/latex/jakeLatexPdfRenderer.js';
import { validatePdfExtractability } from '../src/utils/atsPdfValidator.js';
import { ATS_SEVERITIES } from '../src/models/atsAnalysis.js';

describe('ATS PDF Text Extraction & Validation (Batch 9)', () => {
  const sampleCandidate = createEmptyCanonicalResume({
    basics: {
      name: 'Morgan Stanley',
      email: 'morgan.stanley@example.edu',
      phone: '+1 (555) 987-6543',
      location: 'Atlanta, GA'
    },
    skills: [
      {
        id: 'sk-1',
        category: 'Technical Skills',
        skills: ['Python', 'SQL', 'Docker']
      }
    ],
    experience: [
      {
        id: 'exp-1',
        position: 'Software Developer',
        company: 'Vanguard Systems',
        startDate: '2022',
        endDate: '2024',
        bullets: [
          {
            id: 'b-1',
            text: 'Constructed automated data pipelines using Python and Docker.'
          }
        ]
      }
    ],
    education: [
      {
        id: 'edu-1',
        institution: 'Georgia Institute of Technology',
        degree: 'B.S.',
        field: 'Computer Science'
      }
    ]
  });

  it('generates Jake ATS PDF, extracts text via pdfjs-dist, and verifies all canonical content survived', async () => {
    // 1. Generate Jake ATS LaTeX Source & Render Vector PDF Bytes
    const latexSource = generateJakeLatex(sampleCandidate);
    const pdfBytes = await renderJakeLatexToPdfBytes(latexSource);

    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    expect(pdfBytes.length).toBeGreaterThan(1000);

    // 2. Validate PDF Text Extractability
    const validation = await validatePdfExtractability(sampleCandidate, pdfBytes);

    expect(validation.verified).toBe(true);
    expect(validation.extractedText.length).toBeGreaterThan(100);

    // Verify canonical fields survived in extracted text stream
    const norm = validation.extractedText.toLowerCase();
    expect(norm).toContain('morgan stanley');
    expect(norm).toContain('morgan.stanley@example.edu');
    expect(norm).toContain('vanguard systems');
    expect(norm).toContain('data pipelines');

    // Verify success finding
    const successFinding = validation.findings.find((f) => f.ruleId === 'pdf_extraction_verified');
    expect(successFinding).toBeDefined();
    expect(successFinding.severity).toBe(ATS_SEVERITIES.SUCCESS);
  });

  it('defensively detects when critical content is omitted from extracted text', async () => {
    const incompleteExtractedText = 'Some random text without the candidate name or employer.';
    const validation = await validatePdfExtractability(sampleCandidate, incompleteExtractedText);

    expect(validation.verified).toBe(false);
    expect(validation.findings.some((f) => f.ruleId === 'pdf_missing_name')).toBe(true);
  });
});
