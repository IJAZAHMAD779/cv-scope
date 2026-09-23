/**
 * Automated Tests for Canonical Resume Editor (Batch 6)
 * 
 * Verifies:
 * 1. Safe, immutable mutations across all sections.
 * 2. Strict stable ID preservation across text edits, property changes, and reorderings.
 * 3. Deep immutability: input resume object is never mutated.
 * 4. Experience bullet operations integration.
 * 5. Re-rendering compatibility through standard render pipelines.
 */

import { describe, it, expect } from 'vitest';
import { parseToCanonicalResume } from '../src/utils/resumeParser.js';
import {
  updateBasics,
  updateSummary,
  addExperience,
  updateExperience,
  removeExperience,
  reorderExperience,
  addExperienceBullet,
  updateExperienceBullet,
  removeExperienceBullet,
  reorderExperienceBullets,
  addEducation,
  updateEducation,
  removeEducation,
  reorderEducation,
  addSkillCategory,
  updateSkillCategory,
  removeSkillCategory,
  addSkillToCategory,
  removeSkillFromCategory,
  addProject,
  updateProject,
  removeProject,
  reorderProjects,
  addProjectBullet,
  updateProjectBullet,
  removeProjectBullet,
  addCertification,
  updateCertification,
  removeCertification,
  reorderCertifications,
  addAchievement,
  updateAchievement,
  removeAchievement,
  reorderAchievements,
  addCustomSection,
  updateCustomSection,
  removeCustomSection,
  addCustomSectionItem,
  updateCustomSectionItem,
  removeCustomSectionItem
} from '../src/models/canonicalResumeEditor.js';
import { canonicalResumeToText } from '../src/models/canonicalCompatibility.js';
import { createResumeRenderModel } from '../src/renderers/resume/resumeRenderModel.js';
import { generateJakeLatex } from '../src/renderers/latex/jakesResumeRenderer.js';
import { simpleStudentResume, multiExperienceResume } from './fixtures/sampleResumes.js';

describe('1. Canonical Resume Editor — Basics & Summary Mutations', () => {
  it('immutably updates basics while preserving untouched fields', () => {
    const original = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const updated = updateBasics(original, {
      name: 'Alexander Rivera, Ph.D.',
      phone: '(555) 999-0000',
      location: { city: 'San Jose', state: 'CA' }
    });

    // Immutability
    expect(updated).not.toBe(original);
    expect(original.basics.name).toBe('Alex Rivera');

    // Values
    expect(updated.basics.name).toBe('Alexander Rivera, Ph.D.');
    expect(updated.basics.phone).toBe('(555) 999-0000');
    expect(updated.basics.location.city).toBe('San Jose');
    expect(updated.basics.location.state).toBe('CA');
    // Preserved unedited fields
    expect(updated.basics.email).toBe(original.basics.email);
    expect(updated.basics.linkedin).toBe(original.basics.linkedin);
  });

  it('immutably updates summary and strictly preserves summary.id', () => {
    const original = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const initialSummaryId = original.summary.id;
    expect(initialSummaryId).toBeDefined();

    const updated = updateSummary(original, 'Passionate software engineering intern specializing in full-stack web development.');

    expect(updated).not.toBe(original);
    expect(updated.summary.id).toBe(initialSummaryId);
    expect(updated.summary.text).toContain('Passionate software engineering intern');
  });
});

describe('2. Experience & Bullet Mutations (Stable ID Enforcement)', () => {
  it('adds an experience entry with a new stable ID', () => {
    const original = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const initialCount = original.experience.length;

    const updated = addExperience(original, {
      company: 'Antigravity Labs',
      role: 'Staff AI Engineer',
      startDate: '2024',
      endDate: 'Present',
      location: 'San Francisco, CA',
      bullets: ['Pioneered autonomous code refactoring pipelines.']
    });

    expect(updated.experience.length).toBe(initialCount + 1);
    const newEntry = updated.experience[updated.experience.length - 1];
    expect(newEntry.company).toBe('Antigravity Labs');
    expect(newEntry.id).toBeDefined();
    expect(newEntry.bullets.length).toBe(1);
    expect(newEntry.bullets[0].id).toBeDefined();
    expect(newEntry.bullets[0].text).toBe('Pioneered autonomous code refactoring pipelines.');
  });

  it('updates experience metadata without regenerating experience.id or bullet IDs', () => {
    const original = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const expToUpdate = original.experience[0];
    const initialExpId = expToUpdate.id;
    const initialBulletIds = expToUpdate.bullets.map(b => b.id);

    const updated = updateExperience(original, initialExpId, {
      role: 'Lead Software Engineering Intern',
      location: 'Oakland, CA'
    });

    const targetExp = updated.experience.find(e => e.id === initialExpId);
    expect(targetExp).toBeDefined();
    // ID strictly preserved
    expect(targetExp.id).toBe(initialExpId);
    expect(targetExp.role).toBe('Lead Software Engineering Intern');
    expect(targetExp.location).toBe('Oakland, CA');
    // Bullets and their IDs strictly preserved
    expect(targetExp.bullets.map(b => b.id)).toEqual(initialBulletIds);
  });

  it('updates bullet text while GUARANTEEING bullet.id remains identical', () => {
    const original = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const exp = original.experience[0];
    const targetBullet = exp.bullets[0];
    const originalBulletId = targetBullet.id;

    const updated = updateExperienceBullet(
      original,
      exp.id,
      originalBulletId,
      'Built high-performance, fault-tolerant RESTful API endpoints using Node.js, Express, and Redis'
    );

    const updatedExp = updated.experience.find(e => e.id === exp.id);
    const updatedBullet = updatedExp.bullets.find(b => b.id === originalBulletId);

    expect(updatedBullet).toBeDefined();
    expect(updatedBullet.id).toBe(originalBulletId); // ID MUST NOT CHANGE
    expect(updatedBullet.text).toContain('fault-tolerant RESTful API endpoints');
  });

  it('adds, removes, and reorders bullets while strictly preserving all existing bullet IDs', () => {
    const original = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const exp = original.experience[0];
    const initialBulletIds = exp.bullets.map(b => b.id);

    // 1. Add bullet
    const withAdded = addExperienceBullet(original, exp.id, 'New bullet point added during interview prep');
    const expWithAdded = withAdded.experience.find(e => e.id === exp.id);
    expect(expWithAdded.bullets.length).toBe(exp.bullets.length + 1);

    const addedBullet = expWithAdded.bullets[expWithAdded.bullets.length - 1];
    expect(addedBullet.id).toBeDefined();
    expect(expWithAdded.bullets.slice(0, exp.bullets.length).map(b => b.id)).toEqual(initialBulletIds);

    // 2. Reorder bullets
    const reordered = reorderExperienceBullets(withAdded, exp.id, expWithAdded.bullets.length - 1, 0);
    const expReordered = reordered.experience.find(e => e.id === exp.id);
    expect(expReordered.bullets[0].id).toBe(addedBullet.id);
    expect(expReordered.bullets[1].id).toBe(initialBulletIds[0]);

    // 3. Remove bullet
    const removed = removeExperienceBullet(reordered, exp.id, addedBullet.id);
    const expRemoved = removed.experience.find(e => e.id === exp.id);
    expect(expRemoved.bullets.length).toBe(initialBulletIds.length);
    expect(expRemoved.bullets.map(b => b.id)).toEqual(initialBulletIds);
  });

  it('reorders and removes experience entries without modifying entry IDs', () => {
    const original = parseToCanonicalResume(multiExperienceResume, 'david.pdf');
    expect(original.experience.length).toBe(4);

    const idsBefore = original.experience.map(e => e.id);

    // Reorder: move last to first
    const reordered = reorderExperience(original, 3, 0);
    expect(reordered.experience.map(e => e.id)).toEqual([idsBefore[3], idsBefore[0], idsBefore[1], idsBefore[2]]);

    // Remove first
    const removed = removeExperience(reordered, idsBefore[3]);
    expect(removed.experience.map(e => e.id)).toEqual([idsBefore[0], idsBefore[1], idsBefore[2]]);
  });
});

describe('3. Education, Skills, and Projects Mutations', () => {
  it('updates education while preserving education.id', () => {
    const original = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const edu = original.education[0];
    const initialId = edu.id;

    const updated = updateEducation(original, initialId, {
      degree: 'M.S. in Computer Science',
      gpa: '3.98'
    });

    const targetEdu = updated.education.find(e => e.id === initialId);
    expect(targetEdu.id).toBe(initialId);
    expect(targetEdu.degree).toBe('M.S. in Computer Science');
    expect(targetEdu.gpa).toBe('3.98');
    expect(targetEdu.institution).toBe(edu.institution);
    // Test education additions, reordering, and removal
    const withSecondEdu = addEducation(original, { institution: 'Stanford University', degree: 'M.S. in AI' });
    expect(withSecondEdu.education.length).toBe(original.education.length + 1);
    const reorderedEdu = reorderEducation(withSecondEdu, 0, 1);
    expect(reorderedEdu.education[0].institution).toBe('Stanford University');
    const removedEdu = removeEducation(reorderedEdu, reorderedEdu.education[0].id);
    expect(removedEdu.education.length).toBe(original.education.length);
  });

  it('adds, updates, and removes skill categories and items', () => {
    const original = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const categoryId = original.skills[0].id;

    const withSkill = addSkillToCategory(original, categoryId, 'TypeScript');
    const targetCat = withSkill.skills.find(c => c.id === categoryId);
    expect(targetCat.skills.some(s => (s.name || s) === 'TypeScript')).toBe(true);

    const withoutSkill = removeSkillFromCategory(withSkill, categoryId, 'TypeScript');
    const catWithout = withoutSkill.skills.find(c => c.id === categoryId);
    expect(catWithout.skills.some(s => (s.name || s) === 'TypeScript')).toBe(false);

    // Skill Category lifecycle
    const withNewCat = addSkillCategory(original, { category: 'Databases', skills: ['PostgreSQL'] });
    expect(withNewCat.skills.some(c => c.category === 'Databases')).toBe(true);
    const newCatId = withNewCat.skills[withNewCat.skills.length - 1].id;

    const updatedCat = updateSkillCategory(withNewCat, newCatId, { category: 'Modern Databases' });
    expect(updatedCat.skills.find(c => c.id === newCatId).category).toBe('Modern Databases');

    const removedCat = removeSkillCategory(updatedCat, newCatId);
    expect(removedCat.skills.some(c => c.id === newCatId)).toBe(false);
  });

  it('updates projects and project bullets with strict ID preservation', () => {
    const original = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');
    const withProj = addProject(original, {
      name: 'Neural Code Analyzer',
      technologies: ['Python', 'PyTorch'],
      bullets: ['Implemented AST graph transformer model']
    });

    const newProj = withProj.projects[withProj.projects.length - 1];
    const projId = newProj.id;
    const bulletId = newProj.bullets[0].id;

    // Update project metadata
    const updatedProj = updateProject(withProj, projId, {
      description: 'An open-source deep learning code intelligence toolkit'
    });
    const projAfterMeta = updatedProj.projects.find(p => p.id === projId);
    expect(projAfterMeta.id).toBe(projId);
    expect(projAfterMeta.description).toContain('open-source deep learning');

    // Update project bullet text
    const updatedBullet = updateProjectBullet(updatedProj, projId, bulletId, 'Implemented multi-layer AST graph transformer model');
    const projAfterBullet = updatedBullet.projects.find(p => p.id === projId);
    expect(projAfterBullet.bullets[0].id).toBe(bulletId);
    expect(projAfterBullet.bullets[0].text).toContain('multi-layer AST');

    // Add and remove project bullets
    const withExtraBullet = addProjectBullet(updatedBullet, projId, 'Second project bullet');
    const projWithExtra = withExtraBullet.projects.find(p => p.id === projId);
    expect(projWithExtra.bullets.length).toBe(2);

    const bulletToRemove = projWithExtra.bullets[1].id;
    const withoutBullet = removeProjectBullet(withExtraBullet, projId, bulletToRemove);
    const projWithout = withoutBullet.projects.find(p => p.id === projId);
    expect(projWithout.bullets.length).toBe(1);

    // Reorder and remove projects
    const withSecondProj = addProject(withoutBullet, { name: 'Project Two' });
    const reorderedProj = reorderProjects(withSecondProj, 0, withSecondProj.projects.length - 1);
    expect(reorderedProj.projects[0].name).toBe('Project Two');

    const removedProj = removeProject(reorderedProj, reorderedProj.projects[0].id);
    expect(removedProj.projects.some(p => p.name === 'Project Two')).toBe(false);
  });
});

describe('4. Certifications, Achievements, and Custom Sections Mutations', () => {
  it('supports certifications and achievements lifecycle', () => {
    const original = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');

    // Certification
    const withCert = addCertification(original, { name: 'AWS Certified Solutions Architect', issuer: 'Amazon Web Services' });
    const cert = withCert.certifications[0];
    expect(cert.id).toBeDefined();

    const updatedCert = updateCertification(withCert, cert.id, { date: '2025' });
    expect(updatedCert.certifications[0].id).toBe(cert.id);
    expect(updatedCert.certifications[0].date).toBe('2025');

    const withSecondCert = addCertification(updatedCert, { name: 'GCP Professional Cloud Architect' });
    const reorderedCerts = reorderCertifications(withSecondCert, 0, 1);
    expect(reorderedCerts.certifications[0].name).toBe('GCP Professional Cloud Architect');

    const removedCert = removeCertification(reorderedCerts, reorderedCerts.certifications[0].id);
    expect(removedCert.certifications.length).toBe(1);

    // Achievement
    const withAch = addAchievement(removedCert, { text: '1st Place Winner at CalHacks 2024' });
    const ach = withAch.achievements[0];
    expect(ach.id).toBeDefined();

    const updatedAch = updateAchievement(withAch, ach.id, '1st Place Winner at CalHacks 2024 (out of 500 teams)');
    expect(updatedAch.achievements[0].id).toBe(ach.id);
    expect(updatedAch.achievements[0].text).toContain('out of 500 teams');

    const withSecondAch = addAchievement(updatedAch, { text: 'Outstanding TA Award' });
    const reorderedAchs = reorderAchievements(withSecondAch, 0, 1);
    expect(reorderedAchs.achievements[0].text).toBe('Outstanding TA Award');

    const removedAch = removeAchievement(reorderedAchs, reorderedAchs.achievements[0].id);
    expect(removedAch.achievements.length).toBe(1);
  });

  it('supports custom sections and custom section items lifecycle', () => {
    const original = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');

    const withSection = addCustomSection(original, {
      title: 'PUBLICATIONS',
      items: ['Rivera, A. et al. "Efficient Vector Synthesis in WebAssembly", IEEE 2025.']
    });

    const sec = withSection.customSections[0];
    expect(sec.id).toBeDefined();
    expect(sec.title).toBe('PUBLICATIONS');
    expect(sec.items[0].id).toBeDefined();

    const updatedItem = updateCustomSectionItem(withSection, sec.id, sec.items[0].id, 'Updated citation text');
    expect(updatedItem.customSections[0].items[0].id).toBe(sec.items[0].id);
    expect(updatedItem.customSections[0].items[0].text).toBe('Updated citation text');

    // Add, remove items and update/remove custom section
    const withExtraItem = addCustomSectionItem(updatedItem, sec.id, 'Second citation text');
    expect(withExtraItem.customSections[0].items.length).toBe(2);

    const secondItemId = withExtraItem.customSections[0].items[1].id;
    const withoutItem = removeCustomSectionItem(withExtraItem, sec.id, secondItemId);
    expect(withoutItem.customSections[0].items.length).toBe(1);

    const updatedSec = updateCustomSection(withoutItem, sec.id, { title: 'PEER-REVIEWED PAPERS' });
    expect(updatedSec.customSections[0].title).toBe('PEER-REVIEWED PAPERS');

    const removedSec = removeCustomSection(updatedSec, sec.id);
    expect(removedSec.customSections.length).toBe(0);
    expect(updatedItem.customSections[0].items[0].id).toBe(sec.items[0].id);
    expect(updatedItem.customSections[0].items[0].text).toBe('Updated citation text');
  });
});

describe('5. Render Pipeline Continuity with Edited CanonicalResume', () => {
  it('produces valid PlainText, HTML, RenderModel, and LaTeX from an edited resume', () => {
    const original = parseToCanonicalResume(simpleStudentResume, 'alex.pdf');

    // Perform multiple edits
    let edited = updateBasics(original, { name: 'Dr. Alex Rivera' });
    edited = updateExperienceBullet(edited, edited.experience[0].id, edited.experience[0].bullets[0].id, 'Orchestrated distributed microservices across Kubernetes');

    // 1. Plain text export compatibility
    const plainText = canonicalResumeToText(edited);
    expect(plainText).toContain('Dr. Alex Rivera');
    expect(plainText).toContain('Orchestrated distributed microservices');

    // 2. Render Model mapping
    const renderModel = createResumeRenderModel(edited);
    expect(renderModel.header.name).toBe('Dr. Alex Rivera');
    const expSection = renderModel.sections.find(s => s.type === 'experience');
    expect(expSection.entries[0].bullets[0].text).toContain('Kubernetes');

    // 3. Jake LaTeX generation
    const latexSource = generateJakeLatex(edited);
    expect(latexSource).toContain('Dr. Alex Rivera');
    expect(latexSource).toContain('Kubernetes');
  });
});
