import { describe, it, expect } from 'vitest';
import { parseToCanonicalResume, parseResumeStructure } from '../src/utils/resumeParser.js';
import { canonicalResumeToText, canonicalResumeToLegacyStructure } from '../src/models/canonicalCompatibility.js';
import { professionalResume, simpleStudentResume } from './fixtures/sampleResumes.js';

describe('Canonical Resume Compatibility Layer', () => {
  it('converts canonical resume to plain text without losing critical content', () => {
    const canonical = parseToCanonicalResume(professionalResume, { fileName: 'Marcus_Vance.pdf' });
    const textOutput = canonicalResumeToText(canonical);

    expect(typeof textOutput).toBe('string');
    expect(textOutput).toContain('Marcus Vance');
    expect(textOutput).toContain('marcus.vance@techcorp.io');
    expect(textOutput).toContain('Principal Software Architect');
    expect(textOutput).toContain('Enterprise Cloud Systems');
    expect(textOutput).toContain('Architected event-driven microservices infrastructure');
    expect(textOutput).toContain('Fintech Global Inc');
    expect(textOutput).toContain('Texas A&M University');
    expect(textOutput).toContain('Go, Java, Python');
  });

  it('converts canonical resume to legacy structure expected by ImprovedDraftPreview', () => {
    const canonical = parseToCanonicalResume(simpleStudentResume, { fileName: 'Alex_Rivera.pdf' });
    const legacy = canonicalResumeToLegacyStructure(canonical);

    expect(legacy.name).toBe('Alex Rivera');
    expect(Array.isArray(legacy.contactItems)).toBe(true);
    expect(legacy.contactItems).toContain('alex.rivera@university.edu');
    expect(legacy.contactItems).toContain('(555) 234-5678');

    expect(Array.isArray(legacy.sections)).toBe(true);
    const sectionTitles = legacy.sections.map((s) => s.title);
    expect(sectionTitles).toContain('EXPERIENCE');
    expect(sectionTitles).toContain('EDUCATION');
    expect(sectionTitles).toContain('SKILLS');

    const expSection = legacy.sections.find((s) => s.title === 'EXPERIENCE');
    const bulletItems = expSection.items.filter((i) => i.type === 'bullet');
    expect(bulletItems.length).toBe(2);
    expect(bulletItems[0].text).toContain('Built RESTful API endpoints');
  });

  it('verifies that legacy parseResumeStructure continues to operate without breaking', () => {
    const legacyParsed = parseResumeStructure(simpleStudentResume, 'Alex_Rivera.pdf');

    expect(legacyParsed.name).toBe('Alex Rivera');
    expect(Array.isArray(legacyParsed.contactItems)).toBe(true);
    expect(Array.isArray(legacyParsed.sections)).toBe(true);
    expect(legacyParsed.sections.length).toBeGreaterThan(0);
  });
});
