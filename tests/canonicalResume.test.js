import { describe, it, expect } from 'vitest';
import {
  SCHEMA_VERSION,
  generateStableId,
  fnv1aHash,
  createEmptyCanonicalResume,
  createExperienceEntry,
  createEducationEntry,
  createSkillCategory,
  createProjectEntry,
  createBulletEntry,
  updateBulletEntry,
  addBulletEntry,
  removeBulletEntry,
  reorderBulletEntries,
  validateCanonicalResume,
  normalizeCanonicalResume
} from '../src/models/canonicalResume.js';

describe('Canonical Resume Model — Schema, Defaults & Validation', () => {
  it('creates an empty canonical resume with standard defaults', () => {
    const resume = createEmptyCanonicalResume();

    expect(resume.version).toBe(SCHEMA_VERSION);
    expect(typeof resume.id).toBe('string');
    expect(resume.id.startsWith('doc_')).toBe(true);

    expect(resume.basics.name).toBe('');
    expect(resume.basics.email).toBe('');
    expect(resume.basics.phone).toBe('');
    expect(resume.basics.location).toEqual({ city: '', state: '', country: '', raw: '' });
    expect(resume.basics.otherLinks).toEqual([]);

    expect(Array.isArray(resume.experience)).toBe(true);
    expect(Array.isArray(resume.education)).toBe(true);
    expect(Array.isArray(resume.skills)).toBe(true);
    expect(Array.isArray(resume.projects)).toBe(true);
    expect(Array.isArray(resume.certifications)).toBe(true);
    expect(Array.isArray(resume.achievements)).toBe(true);
    expect(Array.isArray(resume.customSections)).toBe(true);

    expect(typeof resume.metadata.parsedAt).toBe('string');
    expect(resume.metadata.rawWordCount).toBe(0);
  });

  it('validates a complete, valid canonical resume successfully', () => {
    const valid = createEmptyCanonicalResume({
      basics: {
        name: 'Jane Doe',
        email: 'jane@example.com',
        phone: '(555) 123-4567',
        location: { raw: 'San Francisco, CA' }
      },
      summary: { text: 'Experienced engineer.' },
      experience: [
        createExperienceEntry({
          company: 'Acme Corp',
          role: 'Senior Engineer',
          startDate: '2022',
          endDate: 'Present',
          isCurrent: true,
          bullets: ['Led migration to cloud architecture', 'Mentored 4 developers']
        })
      ]
    });

    const result = validateCanonicalResume(valid);
    expect(result.isValid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.data).toBe(valid);
  });

  it('predictably flags validation errors on malformed objects', () => {
    // Null candidate
    expect(validateCanonicalResume(null).isValid).toBe(false);

    // Empty ID
    const badId = { ...createEmptyCanonicalResume(), id: '' };
    const resId = validateCanonicalResume(badId);
    expect(resId.isValid).toBe(false);
    expect(resId.errors.some((e) => e.path === 'id')).toBe(true);

    // Invalid basics type
    const badBasics = { ...createEmptyCanonicalResume(), basics: 'invalid' };
    const resBasics = validateCanonicalResume(badBasics);
    expect(resBasics.isValid).toBe(false);
    expect(resBasics.errors.some((e) => e.path === 'basics')).toBe(true);

    // Invalid experience bullet structure
    const badBullets = createEmptyCanonicalResume({
      experience: [{ id: 'exp_1', bullets: ['plain string instead of object with id'] }]
    });
    const resBullets = validateCanonicalResume(badBullets);
    expect(resBullets.isValid).toBe(false);
    expect(resBullets.errors.some((e) => e.path.includes('bullets'))).toBe(true);
  });

  it('normalizes arbitrary or partial inputs into a 100% valid CanonicalResume', () => {
    const rawPartial = {
      name: 'Partial Candidate',
      email: 'partial@test.com',
      location: 'Austin, TX',
      summary: 'Partial summary string',
      experience: [
        {
          company: 'Startup X',
          role: 'Full Stack Dev',
          bullets: ['Shipped 5 features']
        }
      ]
    };

    const normalized = normalizeCanonicalResume(rawPartial);
    const validation = validateCanonicalResume(normalized);

    expect(validation.isValid).toBe(true);
    expect(normalized.basics.name).toBe('Partial Candidate');
    expect(normalized.basics.email).toBe('partial@test.com');
    expect(normalized.basics.location.raw).toBe('Austin, TX');
    expect(normalized.summary.text).toBe('Partial summary string');
    expect(normalized.experience.length).toBe(1);
    expect(normalized.experience[0].bullets[0].text).toBe('Shipped 5 features');
    expect(typeof normalized.experience[0].bullets[0].id).toBe('string');
  });

  it('creates individual typed entity entries with stable IDs', () => {
    const edu = createEducationEntry({ institution: 'Stanford', degree: 'MS' });
    expect(edu.id.startsWith('edu_')).toBe(true);
    expect(edu.institution).toBe('Stanford');

    const sc = createSkillCategory({ category: 'Backend', skills: ['Node', 'Go'] });
    expect(sc.id.startsWith('skill_cat_')).toBe(true);
    expect(sc.skills.length).toBe(2);

    const proj = createProjectEntry({ name: 'CV Scope', technologies: ['React'] });
    expect(proj.id.startsWith('proj_')).toBe(true);
    expect(proj.technologies).toContain('React');
  });
});

describe('Canonical Resume Model — Stable ID Generation', () => {
  it('generates identical IDs deterministically when given the same seed content', () => {
    const id1 = generateStableId('exp', 'Google Senior Software Engineer 2021');
    const id2 = generateStableId('exp', 'Google Senior Software Engineer 2021');
    const idDifferent = generateStableId('exp', 'Meta Senior Software Engineer 2021');

    expect(id1).toBe(id2);
    expect(id1).not.toBe(idDifferent);
    expect(id1.startsWith('exp_')).toBe(true);
  });

  it('ensures experience bullets receive stable IDs anchored to role and content', () => {
    const exp = createExperienceEntry({
      company: 'TechCorp',
      role: 'Staff Engineer',
      startDate: '2020',
      bullets: [
        'Architected Kubernetes cluster',
        'Reduced downtime by 99.9%'
      ]
    });

    expect(exp.bullets.length).toBe(2);
    expect(exp.bullets[0].id.startsWith('bullet_')).toBe(true);
    expect(exp.bullets[1].id.startsWith('bullet_')).toBe(true);
    expect(exp.bullets[0].id).not.toBe(exp.bullets[1].id);

    // Re-creating with exact same content produces the same bullet IDs
    const expCopy = createExperienceEntry({
      company: 'TechCorp',
      role: 'Staff Engineer',
      startDate: '2020',
      bullets: [
        'Architected Kubernetes cluster',
        'Reduced downtime by 99.9%'
      ]
    });
    expect(exp.bullets[0].id).toBe(expCopy.bullets[0].id);
    expect(exp.bullets[1].id).toBe(expCopy.bullets[1].id);
  });

  it('FNV-1a hash function produces non-zero hexadecimal string', () => {
    const hash = fnv1aHash('test content string');
    expect(typeof hash).toBe('string');
    expect(hash.length).toBeGreaterThan(0);
    expect(/^[0-9a-f]+$/i.test(hash)).toBe(true);
  });
});

describe('Canonical Resume Model — Mutation & ID Invariance', () => {
  it('Scenario D: Editing an existing bullet preserves its ID and does NOT recalculate from new text', () => {
    const exp = createExperienceEntry({
      company: 'TechCorp',
      role: 'Engineer',
      bullets: ['Original bullet text']
    });

    const originalBullet = exp.bullets[0];
    const originalId = originalBullet.id;

    // 1. In-place edit via updateBulletEntry
    const updatedBullet = updateBulletEntry(originalBullet, 'Completely rewritten text with 50% performance gains');
    expect(updatedBullet.id).toBe(originalId);
    expect(updatedBullet.text).toBe('Completely rewritten text with 50% performance gains');

    // 2. Direct mutation followed by normalizeCanonicalResume
    exp.bullets[0].text = 'Another drastic modification';
    const resume = createEmptyCanonicalResume({ experience: [exp] });
    const normalized = normalizeCanonicalResume(resume);

    // ID must remain completely unchanged
    expect(normalized.experience[0].bullets[0].id).toBe(originalId);
    expect(normalized.experience[0].bullets[0].text).toBe('Another drastic modification');
  });

  it('Scenario C: Reordering bullets preserves each bullet\'s individual ID', () => {
    const b1 = createBulletEntry('First task');
    const b2 = createBulletEntry('Second task');
    const b3 = createBulletEntry('Third task');

    const originalBullets = [b1, b2, b3];
    const reordered = reorderBulletEntries(originalBullets, 0, 2); // move b1 to end: [b2, b3, b1]

    expect(reordered[0].id).toBe(b2.id);
    expect(reordered[0].text).toBe('Second task');

    expect(reordered[1].id).toBe(b3.id);
    expect(reordered[1].text).toBe('Third task');

    expect(reordered[2].id).toBe(b1.id);
    expect(reordered[2].text).toBe('First task');

    // Normalizing after reordering still maintains identical IDs
    const exp = createExperienceEntry({ company: 'Acme', bullets: reordered });
    expect(exp.bullets[0].id).toBe(b2.id);
    expect(exp.bullets[1].id).toBe(b3.id);
    expect(exp.bullets[2].id).toBe(b1.id);
  });

  it('Scenario E: Removing one bullet preserves neighboring bullet IDs', () => {
    const b1 = createBulletEntry('Bullet A');
    const b2 = createBulletEntry('Bullet B');
    const b3 = createBulletEntry('Bullet C');

    const bullets = [b1, b2, b3];
    const afterRemoval = removeBulletEntry(bullets, b2.id);

    expect(afterRemoval.length).toBe(2);
    expect(afterRemoval[0].id).toBe(b1.id);
    expect(afterRemoval[0].text).toBe('Bullet A');

    expect(afterRemoval[1].id).toBe(b3.id);
    expect(afterRemoval[1].text).toBe('Bullet C');

    // Array index shifted (b3 is now index 1), but its ID is strictly preserved
    const exp = createExperienceEntry({ company: 'Acme', bullets: afterRemoval });
    expect(exp.bullets[0].id).toBe(b1.id);
    expect(exp.bullets[1].id).toBe(b3.id);
  });

  it('Scenario F: Adding a new bullet assigns a unique ID without altering existing bullet IDs', () => {
    const b1 = createBulletEntry('Existing Bullet 1');
    const b2 = createBulletEntry('Existing Bullet 2');
    const bullets = [b1, b2];

    const expanded = addBulletEntry(bullets, 'Brand new added bullet');
    expect(expanded.length).toBe(3);

    // Existing IDs must be 100% identical
    expect(expanded[0].id).toBe(b1.id);
    expect(expanded[1].id).toBe(b2.id);

    // New bullet receives a valid, unique ID
    expect(expanded[2].id.startsWith('bullet_')).toBe(true);
    expect(expanded[2].id).not.toBe(b1.id);
    expect(expanded[2].id).not.toBe(b2.id);
    expect(expanded[2].text).toBe('Brand new added bullet');
  });

  it('Scenario B: Two identical bullet texts under different experience entries have distinct IDs', () => {
    const exp1 = createExperienceEntry({
      company: 'Company Alpha',
      role: 'Manager',
      bullets: ['Responsible for daily operations']
    });
    const exp2 = createExperienceEntry({
      company: 'Company Beta',
      role: 'Manager',
      bullets: ['Responsible for daily operations']
    });

    expect(exp1.id).not.toBe(exp2.id);
    expect(exp1.bullets[0].text).toBe(exp2.bullets[0].text);
    expect(exp1.bullets[0].id).not.toBe(exp2.bullets[0].id);
  });
});

