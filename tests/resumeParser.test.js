import { describe, it, expect } from 'vitest';
import { parseToCanonicalResume, normalizeSectionType } from '../src/utils/resumeParser.js';
import { validateCanonicalResume } from '../src/models/canonicalResume.js';
import {
  simpleStudentResume,
  professionalResume,
  resumeWithProjects,
  resumeWithSkillsCategories,
  resumeWithMissingSections,
  resumeWithUnusualSections,
  multiExperienceResume,
  duplicateBulletsResume
} from './fixtures/sampleResumes.js';

describe('Resume Parser — Canonical Extraction across 8 Fixtures', () => {
  // Fixture 1: Simple Student Resume
  it('Fixture 1: Parses student resume with GPA, contact links, and education details', () => {
    const resume = parseToCanonicalResume(simpleStudentResume, { fileName: 'Alex_Rivera_Resume.pdf' });
    const validation = validateCanonicalResume(resume);

    expect(validation.isValid).toBe(true);
    expect(resume.basics.name).toBe('Alex Rivera');
    expect(resume.basics.email).toBe('alex.rivera@university.edu');
    expect(resume.basics.phone).toBe('(555) 234-5678');
    expect(resume.basics.location.raw).toContain('San Francisco, CA');
    expect(resume.basics.linkedin).toContain('alexrivera-dev');
    expect(resume.basics.github).toContain('arivera');

    // Education
    expect(resume.education.length).toBeGreaterThanOrEqual(1);
    const edu = resume.education[0];
    expect(edu.institution).toContain('University of California');
    expect(edu.gpa).toBe('3.85');

    // Experience
    expect(resume.experience.length).toBe(1);
    expect(resume.experience[0].company).toContain('Campus Tech Solutions');
    expect(resume.experience[0].role).toContain('Software Engineering Intern');
    expect(resume.experience[0].bullets.length).toBe(2);
    expect(resume.experience[0].bullets[0].id.startsWith('bullet_')).toBe(true);

    // Skills
    expect(resume.skills.length).toBeGreaterThanOrEqual(1);
  });

  // Fixture 2: Professional Resume
  it('Fixture 2: Parses professional resume with multiple roles and summary', () => {
    const resume = parseToCanonicalResume(professionalResume, { fileName: 'Marcus_Vance_Staff.docx' });
    const validation = validateCanonicalResume(resume);

    expect(validation.isValid).toBe(true);
    expect(resume.basics.name).toBe('Marcus Vance');
    expect(resume.basics.email).toBe('marcus.vance@techcorp.io');
    expect(resume.summary.text).toContain('Principal Software Architect');

    // Multi-experience
    expect(resume.experience.length).toBe(2);
    expect(resume.experience[0].role).toBe('Principal Engineer');
    expect(resume.experience[0].company).toBe('Enterprise Cloud Systems');
    expect(resume.experience[0].isCurrent).toBe(true);
    expect(resume.experience[0].bullets.length).toBe(3);

    expect(resume.experience[1].role).toBe('Senior Lead Developer');
    expect(resume.experience[1].company).toBe('Fintech Global Inc');
    expect(resume.experience[1].bullets.length).toBe(2);

    // Education entries
    expect(resume.education.length).toBe(2);
  });

  // Fixture 3: Resume with Projects
  it('Fixture 3: Parses projects with extracted technology lists and bullets', () => {
    const resume = parseToCanonicalResume(resumeWithProjects, { fileName: 'Devon_Kim.pdf' });
    const validation = validateCanonicalResume(resume);

    expect(validation.isValid).toBe(true);
    expect(resume.basics.name).toBe('Devon Kim');
    expect(resume.projects.length).toBeGreaterThanOrEqual(2);

    const p1 = resume.projects[0];
    expect(p1.name).toContain('Antigravity Visualizer');
    expect(p1.technologies).toContain('React');
    expect(p1.technologies).toContain('Three.js');
    expect(p1.bullets.length).toBe(2);
  });

  // Fixture 4: Resume with Categorized Skills
  it('Fixture 4: Parses skills organized into categorized groupings', () => {
    const resume = parseToCanonicalResume(resumeWithSkillsCategories, { fileName: 'Sarah_Jenkins.docx' });
    const validation = validateCanonicalResume(resume);

    expect(validation.isValid).toBe(true);
    expect(resume.skills.length).toBe(4);

    const categories = resume.skills.map((s) => s.category);
    expect(categories).toContain('Languages');
    expect(categories).toContain('Frameworks & Libraries');
    expect(categories).toContain('Cloud & Big Data');
    expect(categories).toContain('Developer Tools');

    const langCategory = resume.skills.find((s) => s.category === 'Languages');
    const langNames = langCategory.skills.map((s) => s.name);
    expect(langNames).toContain('Python');
    expect(langNames).toContain('SQL');
  });

  // Fixture 5: Missing Sections
  it('Fixture 5: Conservatively handles missing sections without fabricating data', () => {
    const resume = parseToCanonicalResume(resumeWithMissingSections, { fileName: 'Jordan_Lee.pdf' });
    const validation = validateCanonicalResume(resume);

    expect(validation.isValid).toBe(true);
    expect(resume.basics.name).toBe('Jordan Lee');
    expect(resume.experience.length).toBe(1);
    expect(resume.education.length).toBe(1);

    // Sections not in the resume must NOT be invented
    expect(resume.summary.text).toBe('');
    expect(resume.projects.length).toBe(0);
    expect(resume.certifications.length).toBe(0);
    expect(resume.achievements.length).toBe(0);
  });

  // Fixture 6: Unusual Section Names
  it('Fixture 6: Accurately maps non-standard section headers (WHERE I\'VE BEEN, TECHNICAL TOOLBOX, ACCOLADES)', () => {
    const resume = parseToCanonicalResume(resumeWithUnusualSections, { fileName: 'Elena_Rostova.pdf' });
    const validation = validateCanonicalResume(resume);

    expect(validation.isValid).toBe(true);
    expect(resume.basics.name).toBe('Elena Rostova');

    // "PERSONAL STATEMENT" mapped to summary
    expect(resume.summary.text).toContain('Multidisciplinary product designer');

    // "WHERE I'VE BEEN" mapped to experience
    expect(resume.experience.length).toBe(1);
    expect(resume.experience[0].role).toContain('Lead Product Designer');

    // "TECHNICAL TOOLBOX" mapped to skills
    expect(resume.skills.length).toBeGreaterThanOrEqual(1);

    // "ACCOLADES" mapped to achievements
    expect(resume.achievements.length).toBeGreaterThanOrEqual(1);
    expect(resume.achievements[0].text).toContain('Awwwards Site of the Day');
  });

  // Fixture 7: Multiple Rapid Experiences
  it('Fixture 7: Distinctly extracts multiple sequential roles without merging', () => {
    const resume = parseToCanonicalResume(multiExperienceResume, { fileName: 'David_Chen.pdf' });
    const validation = validateCanonicalResume(resume);

    expect(validation.isValid).toBe(true);
    expect(resume.experience.length).toBe(4);

    const companies = resume.experience.map((e) => e.company);
    expect(companies).toContain('Startup Three');
    expect(companies).toContain('Startup Two');
    expect(companies).toContain('Startup One');
    expect(companies).toContain('Foundation Corp');
  });

  // Fixture 8: Duplicate Bullets across Roles
  it('Fixture 8: Assigns distinct, non-colliding stable IDs to duplicate bullet text in different roles', () => {
    const resume = parseToCanonicalResume(duplicateBulletsResume, { fileName: 'Taylor_Morgan.pdf' });
    const validation = validateCanonicalResume(resume);

    expect(validation.isValid).toBe(true);
    expect(resume.experience.length).toBe(2);

    const role1Bullets = resume.experience[0].bullets;
    const role2Bullets = resume.experience[1].bullets;

    expect(role1Bullets.length).toBe(3);
    expect(role2Bullets.length).toBe(3);

    // Both roles share this identical bullet text:
    expect(role1Bullets[0].text).toBe(role2Bullets[0].text);

    // But their IDs must be completely unique and non-colliding
    expect(role1Bullets[0].id).not.toBe(role2Bullets[0].id);

    // Collect all bullet IDs and verify total uniqueness
    const allBulletIds = [
      ...role1Bullets.map((b) => b.id),
      ...role2Bullets.map((b) => b.id)
    ];
    const uniqueIds = new Set(allBulletIds);
    expect(uniqueIds.size).toBe(allBulletIds.length);
  });

  it('Scenario A: Parsing the same source resume twice generates identical document and entity IDs', () => {
    const parse1 = parseToCanonicalResume(professionalResume, { fileName: 'Marcus_Vance.pdf' });
    const parse2 = parseToCanonicalResume(professionalResume, { fileName: 'Marcus_Vance.pdf' });

    expect(parse1.id).toBe(parse2.id);
    expect(parse1.summary.id).toBe(parse2.summary.id);

    expect(parse1.experience.length).toBe(parse2.experience.length);
    for (let i = 0; i < parse1.experience.length; i++) {
      expect(parse1.experience[i].id).toBe(parse2.experience[i].id);
      expect(parse1.experience[i].bullets.length).toBe(parse2.experience[i].bullets.length);
      for (let j = 0; j < parse1.experience[i].bullets.length; j++) {
        expect(parse1.experience[i].bullets[j].id).toBe(parse2.experience[i].bullets[j].id);
      }
    }

    expect(parse1.education.length).toBe(parse2.education.length);
    for (let i = 0; i < parse1.education.length; i++) {
      expect(parse1.education[i].id).toBe(parse2.education[i].id);
    }
  });
});

describe('Section Normalizer Helper', () => {
  it('normalizes common variants to appropriate section types', () => {
    expect(normalizeSectionType('Summary')).toBe('summary');
    expect(normalizeSectionType('Executive Summary')).toBe('summary');
    expect(normalizeSectionType('Work Experience')).toBe('experience');
    expect(normalizeSectionType('Employment History')).toBe('experience');
    expect(normalizeSectionType('Educational Background')).toBe('education');
    expect(normalizeSectionType('Technical Skills')).toBe('skills');
    expect(normalizeSectionType('Key Projects')).toBe('projects');
    expect(normalizeSectionType('Certifications & Licenses')).toBe('certifications');
    expect(normalizeSectionType('Honors & Awards')).toBe('achievements');
    expect(normalizeSectionType('Volunteering & Community')).toBe('custom');
  });
});
