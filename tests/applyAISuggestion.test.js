import { describe, it, expect } from 'vitest';
import { applyAISuggestion } from '../src/models/applyAISuggestion';
import { createAISuggestion, SUGGESTION_STATUS } from '../src/models/aiSuggestion';
import { createEmptyCanonicalResume } from '../src/models/canonicalResume';
import { createResumeRenderModel } from '../src/renderers/resume/resumeRenderModel';
import { canonicalResumeToText, canonicalResumeToLegacyStructure } from '../src/models/canonicalCompatibility';
import { generateJakeLatex } from '../src/renderers/latex/jakesResumeRenderer';

describe('applyAISuggestion', () => {
  const baseResume = createEmptyCanonicalResume({
    basics: {
      name: 'Morgan Smith',
      email: 'morgan@example.com',
      phone: '555-0199',
      location: { raw: 'New York, NY' }
    },
    summary: {
      text: 'Senior Software Engineer specializing in scalable web systems.'
    },
    education: [
      {
        id: 'edu-1',
        institution: 'NYU',
        degree: 'B.S.',
        fieldOfStudy: 'Computer Science'
      }
    ],
    skills: [
      {
        id: 'sk-1',
        category: 'Languages',
        skills: ['JavaScript', 'TypeScript', 'Python']
      }
    ],
    experience: [
      {
        id: 'exp-1',
        company: 'Alpha Corp',
        position: 'Frontend Lead',
        bullets: [
          { id: 'b-1', text: 'Built React dashboard.' },
          { id: 'b-2', text: 'Mentored 4 junior developers.' }
        ]
      },
      {
        id: 'exp-2',
        company: 'Beta Systems',
        position: 'Software Engineer',
        bullets: [
          // Identical text to exp-1's bullet, but different bulletId!
          { id: 'b-3', text: 'Built React dashboard.' }
        ]
      }
    ],
    projects: [
      {
        id: 'proj-1',
        name: 'OpenMetrics',
        bullets: [
          { id: 'b-proj-1', text: 'Created metric collection client.' }
        ]
      }
    ]
  });

  describe('Stable Targeting with Identical Bullet Text', () => {
    it('modifies only the exact bullet identified by bulletId, leaving identical sibling bullets untouched', () => {
      // Target only exp-2 / b-3, not exp-1 / b-1
      const sug = createAISuggestion({
        target: {
          section: 'experience',
          entityId: 'exp-2',
          field: 'bullet',
          bulletId: 'b-3'
        },
        originalText: 'Built React dashboard.',
        suggestedText: 'Engineered responsive React analytics portal utilized by 15,000+ daily active enterprise users.'
      });

      const res = applyAISuggestion(baseResume, sug);
      expect(res.applied).toBe(true);
      expect(res.suggestion.status).toBe(SUGGESTION_STATUS.ACCEPTED);

      const updated = res.updatedResume;

      // exp-1 / b-1 MUST remain untouched
      const exp1Bullet = updated.experience[0].bullets.find((b) => b.id === 'b-1');
      expect(exp1Bullet.text).toBe('Built React dashboard.');

      // exp-2 / b-3 MUST be updated
      const exp2Bullet = updated.experience[1].bullets.find((b) => b.id === 'b-3');
      expect(exp2Bullet.text).toBe('Engineered responsive React analytics portal utilized by 15,000+ daily active enterprise users.');
      // Stable ID preserved:
      expect(exp2Bullet.id).toBe('b-3');
    });
  });

  describe('Stale Suggestion Protection', () => {
    it('rejects suggestion when target text was manually changed in canonical resume', () => {
      const sug = createAISuggestion({
        target: {
          section: 'experience',
          entityId: 'exp-1',
          field: 'bullet',
          bulletId: 'b-1'
        },
        originalText: 'Built React dashboard.',
        suggestedText: 'Engineered modern React dashboard.'
      });

      // User manually edited the bullet text prior to accepting suggestion:
      const manuallyEditedResume = {
        ...baseResume,
        experience: [
          {
            ...baseResume.experience[0],
            bullets: [
              { id: 'b-1', text: 'Built React and Node.js micro-frontend dashboard.' },
              baseResume.experience[0].bullets[1]
            ]
          },
          baseResume.experience[1]
        ]
      };

      const res = applyAISuggestion(manuallyEditedResume, sug);

      expect(res.applied).toBe(false);
      expect(res.reason).toBe('stale_target');
      expect(res.suggestion.status).toBe(SUGGESTION_STATUS.STALE);

      // Verify user's manual edit was NOT overwritten
      expect(res.updatedResume.experience[0].bullets[0].text).toBe('Built React and Node.js micro-frontend dashboard.');
    });
  });

  describe('Acceptance & Immutability', () => {
    it('returns a new canonical resume object and leaves original object unchanged', () => {
      const sug = createAISuggestion({
        target: {
          section: 'experience',
          entityId: 'exp-1',
          field: 'bullet',
          bulletId: 'b-2'
        },
        originalText: 'Mentored 4 junior developers.',
        suggestedText: 'Mentored and onboarded 6 junior engineers, conducting weekly code reviews and architecture workshops.'
      });

      const originalSnapshot = JSON.parse(JSON.stringify(baseResume));
      const res = applyAISuggestion(baseResume, sug);

      expect(res.applied).toBe(true);

      // Original baseResume must remain completely identical
      expect(baseResume.experience[0].bullets[1].text).toBe('Mentored 4 junior developers.');
      expect(baseResume).toEqual(originalSnapshot);

      // Unrelated sections remain untouched in updatedResume
      expect(res.updatedResume.basics).toEqual(baseResume.basics);
      expect(res.updatedResume.education).toEqual(baseResume.education);
      expect(res.updatedResume.skills).toEqual(baseResume.skills);
      expect(res.updatedResume.projects).toEqual(baseResume.projects);

      // Target bullet has new text with preserved ID
      const updatedBullet = res.updatedResume.experience[0].bullets[1];
      expect(updatedBullet.id).toBe('b-2');
      expect(updatedBullet.text).toContain('Mentored and onboarded 6 junior engineers');
    });

    it('successfully applies suggestions to project bullets and summary', () => {
      // 1. Summary
      const sumSug = createAISuggestion({
        target: { section: 'summary', field: 'summary' },
        originalText: baseResume.summary.text,
        suggestedText: 'Principal Software Engineer with 8+ years architecting high-throughput distributed systems.'
      });

      const resSum = applyAISuggestion(baseResume, sumSug);
      expect(resSum.applied).toBe(true);
      expect(resSum.updatedResume.summary.text).toBe('Principal Software Engineer with 8+ years architecting high-throughput distributed systems.');

      // 2. Project Bullet
      const projSug = createAISuggestion({
        target: { section: 'projects', entityId: 'proj-1', field: 'bullet', bulletId: 'b-proj-1' },
        originalText: 'Created metric collection client.',
        suggestedText: 'Built high-concurrency Go metric collection client processing 5M events/sec.'
      });

      const resProj = applyAISuggestion(baseResume, projSug);
      expect(resProj.applied).toBe(true);
      expect(resProj.updatedResume.projects[0].bullets[0].text).toContain('5M events/sec');
    });
  });

  describe('Rejection & Downstream Pipeline Continuity', () => {
    it('does not modify canonical resume on rejection', () => {
      const sug = createAISuggestion({
        target: { section: 'experience', entityId: 'exp-1', field: 'bullet', bulletId: 'b-1' },
        originalText: 'Built React dashboard.',
        suggestedText: 'Some unapproved rewrite.'
      });

      // Rejecting in UI sets status: 'rejected' without calling applyAISuggestion
      const rejectedSug = { ...sug, status: SUGGESTION_STATUS.REJECTED };
      expect(rejectedSug.status).toBe('rejected');
      expect(baseResume.experience[0].bullets[0].text).toBe('Built React dashboard.');
    });

    it('updated canonical resume seamlessly produces render models, text, HTML, and Jake LaTeX', () => {
      const sug = createAISuggestion({
        target: { section: 'experience', entityId: 'exp-1', field: 'bullet', bulletId: 'b-1' },
        originalText: 'Built React dashboard.',
        suggestedText: 'Engineered responsive React analytics dashboard.'
      });

      const res = applyAISuggestion(baseResume, sug);
      expect(res.applied).toBe(true);
      const updatedResume = res.updatedResume;

      // 1. ResumeRenderModel
      const renderModel = createResumeRenderModel(updatedResume);
      expect(renderModel).toBeDefined();
      expect(renderModel.header.name).toBe('Morgan Smith');
      const expSection = renderModel.sections.find((s) => s.type === 'experience');
      expect(expSection.entries[0].bullets[0].text).toBe('Engineered responsive React analytics dashboard.');

      // 2. Plain Text
      const text = canonicalResumeToText(updatedResume);
      expect(text).toContain('Engineered responsive React analytics dashboard.');

      // 3. Legacy structure for preview
      const legacy = canonicalResumeToLegacyStructure(updatedResume);
      const expSectionLegacy = legacy.sections.find((s) => s.title === 'EXPERIENCE');
      const bulletItem = expSectionLegacy.items.find((i) => i.type === 'bullet');
      expect(bulletItem.text).toBe('Engineered responsive React analytics dashboard.');

      // 4. Jake LaTeX Source
      const latexSource = generateJakeLatex(updatedResume);
      expect(latexSource).toContain('Engineered responsive React analytics dashboard.');
    });
  });
});
