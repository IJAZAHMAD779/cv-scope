/**
 * Automated Tests for Canonical Resume Validation (Batch 6)
 * 
 * Verifies:
 * 1. Valid CanonicalResume passes validation cleanly without errors or warnings.
 * 2. Structural errors (missing required root, invalid types, duplicate IDs).
 * 3. Content warnings for incomplete but editable fields (missing name, email, empty summary).
 * 4. Non-throwing behavior on null, undefined, or malformed input objects.
 */

import { describe, it, expect } from 'vitest';
import { validateCanonicalResume } from '../src/models/canonicalResumeValidation.js';
import { parseToCanonicalResume } from '../src/utils/resumeParser.js';
import { simpleStudentResume } from './fixtures/sampleResumes.js';

describe('Canonical Resume Validation', () => {
  it('validates a complete, authentic CanonicalResume with valid=true', () => {
    const resume = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const result = validateCanonicalResume(resume);

    expect(result.valid).toBe(true);
    expect(result.errors.length).toBe(0);
  });

  it('rejects null or non-object inputs safely without throwing', () => {
    const nullResult = validateCanonicalResume(null);
    expect(nullResult.valid).toBe(false);
    expect(nullResult.errors[0].path).toBe('root');

    const strResult = validateCanonicalResume('not an object');
    expect(strResult.valid).toBe(false);
    expect(strResult.errors[0].path).toBe('root');
  });

  it('detects missing root identifiers and non-array collections', () => {
    const corruptResume = {
      id: '',
      version: 123, // should be string
      basics: null,
      summary: null,
      experience: 'not-an-array',
      education: null
    };

    const result = validateCanonicalResume(corruptResume);
    expect(result.valid).toBe(false);

    const paths = result.errors.map(e => e.path);
    expect(paths).toContain('id');
    expect(paths).toContain('version');
    expect(paths).toContain('basics');
    expect(paths).toContain('summary');
    expect(paths).toContain('experience');
    expect(paths).toContain('education');
  });

  it('detects duplicate entity IDs across documents and sub-entities', () => {
    const resume = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');

    // Force a duplicate ID between two bullets
    resume.experience[0].bullets[1].id = resume.experience[0].bullets[0].id;

    const result = validateCanonicalResume(resume);
    expect(result.valid).toBe(false);

    const duplicateError = result.errors.find(e => e.message.includes('Duplicate entity ID'));
    expect(duplicateError).toBeDefined();
    expect(duplicateError.path).toContain('experience[0].bullets[1].id');
  });

  it('returns warnings rather than errors for incomplete but editable content', () => {
    const partialResume = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');

    // Clear candidate name and email
    partialResume.basics.name = '';
    partialResume.basics.email = '';
    partialResume.summary.text = '';

    const result = validateCanonicalResume(partialResume);

    // Structural integrity is still valid!
    expect(result.valid).toBe(true);
    expect(result.errors.length).toBe(0);

    // Warnings are populated
    expect(result.warnings.length).toBeGreaterThan(0);
    const warningPaths = result.warnings.map(w => w.path);
    expect(warningPaths).toContain('basics.name');
    expect(warningPaths).toContain('basics.email');
    expect(warningPaths).toContain('summary.text');
  });
});
