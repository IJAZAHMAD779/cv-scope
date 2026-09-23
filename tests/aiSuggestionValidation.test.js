import { describe, it, expect } from 'vitest';
import {
  validateAISuggestion,
  checkSuggestionStaleness,
  resolveTargetText
} from '../src/models/aiSuggestionValidation';
import { createAISuggestion } from '../src/models/aiSuggestion';
import { createEmptyCanonicalResume } from '../src/models/canonicalResume';

describe('AISuggestion Validation & Staleness Detection', () => {
  const sampleResume = createEmptyCanonicalResume({
    basics: { name: 'Alex Developer' },
    summary: { text: 'Full-stack developer.' },
    experience: [
      {
        id: 'exp-101',
        company: 'TechFlow',
        position: 'Senior Engineer',
        bullets: [
          { id: 'b-201', text: 'Built real-time messaging pipeline.' },
          { id: 'b-202', text: 'Maintained Kubernetes clusters.' }
        ]
      }
    ],
    projects: [
      {
        id: 'proj-301',
        name: 'CacheLayer',
        bullets: [
          { id: 'b-401', text: 'Implemented Redis caching system.' }
        ]
      }
    ]
  });

  describe('validateAISuggestion', () => {
    it('passes for a valid canonical bullet suggestion', () => {
      const sug = createAISuggestion({
        target: {
          section: 'experience',
          entityId: 'exp-101',
          field: 'bullet',
          bulletId: 'b-201'
        },
        originalText: 'Built real-time messaging pipeline.',
        suggestedText: 'Engineered distributed WebSocket messaging pipeline supporting 50k concurrent connections.'
      });

      const res = validateAISuggestion(sug, sampleResume);
      expect(res.valid).toBe(true);
      expect(res.errors).toHaveLength(0);
    });

    it('defensively handles null or non-object input without throwing', () => {
      expect(validateAISuggestion(null, sampleResume).valid).toBe(false);
      expect(validateAISuggestion(undefined, sampleResume).valid).toBe(false);
      expect(validateAISuggestion('string-input', sampleResume).valid).toBe(false);
    });

    it('rejects suggestion missing id or with invalid status', () => {
      const sug = createAISuggestion({
        target: { section: 'experience', entityId: 'exp-101', field: 'bullet', bulletId: 'b-201' },
        originalText: 'Built real-time messaging pipeline.',
        suggestedText: 'Improved pipeline.'
      });

      const invalidStatus = { ...sug, status: 'unknown_status' };
      expect(validateAISuggestion(invalidStatus, sampleResume).valid).toBe(false);

      const missingId = { ...sug, id: '' };
      expect(validateAISuggestion(missingId, sampleResume).valid).toBe(false);
    });

    it('rejects suggestion with unsupported section or missing target', () => {
      const sugNoTarget = createAISuggestion({
        suggestedText: 'Some replacement.'
      });
      sugNoTarget.target = null;
      expect(validateAISuggestion(sugNoTarget, sampleResume).valid).toBe(false);

      const sugBadSection = createAISuggestion({
        target: { section: 'unsupported_section_name' },
        suggestedText: 'Some replacement.'
      });
      expect(validateAISuggestion(sugBadSection, sampleResume).valid).toBe(false);
    });

    it('detects when target entity or bullet does not exist in canonical resume', () => {
      const nonExistentExp = createAISuggestion({
        target: { section: 'experience', entityId: 'exp-non-existent', field: 'bullet', bulletId: 'b-201' },
        originalText: 'Something',
        suggestedText: 'Something better'
      });
      const resExp = validateAISuggestion(nonExistentExp, sampleResume);
      expect(resExp.valid).toBe(false);
      expect(resExp.errors[0]).toContain('does not exist in resume');

      const nonExistentBullet = createAISuggestion({
        target: { section: 'experience', entityId: 'exp-101', field: 'bullet', bulletId: 'b-fake-id' },
        originalText: 'Something',
        suggestedText: 'Something better'
      });
      const resBullet = validateAISuggestion(nonExistentBullet, sampleResume);
      expect(resBullet.valid).toBe(false);
      expect(resBullet.errors[0]).toContain('does not exist in experience entry');
    });

    it('rejects empty or whitespace-only suggestedText', () => {
      const emptySuggested = createAISuggestion({
        target: { section: 'experience', entityId: 'exp-101', field: 'bullet', bulletId: 'b-201' },
        originalText: 'Built real-time messaging pipeline.',
        suggestedText: '   '
      });
      const res = validateAISuggestion(emptySuggested, sampleResume);
      expect(res.valid).toBe(false);
      expect(res.errors[0]).toContain('suggestedText');
    });
  });

  describe('resolveTargetText & checkSuggestionStaleness', () => {
    it('resolves current target text for experience bullets, project bullets, and summary', () => {
      expect(
        resolveTargetText({ section: 'experience', entityId: 'exp-101', field: 'bullet', bulletId: 'b-201' }, sampleResume)
      ).toBe('Built real-time messaging pipeline.');

      expect(
        resolveTargetText({ section: 'projects', entityId: 'proj-301', field: 'bullet', bulletId: 'b-401' }, sampleResume)
      ).toBe('Implemented Redis caching system.');

      expect(
        resolveTargetText({ section: 'summary', field: 'summary' }, sampleResume)
      ).toBe('Full-stack developer.');
    });

    it('reports not stale when current resume text matches originalText', () => {
      const sug = createAISuggestion({
        target: { section: 'experience', entityId: 'exp-101', field: 'bullet', bulletId: 'b-201' },
        originalText: 'Built real-time messaging pipeline.',
        suggestedText: 'Engineered real-time Kafka & WebSocket pipeline.'
      });

      const staleness = checkSuggestionStaleness(sug, sampleResume);
      expect(staleness.isStale).toBe(false);
      expect(staleness.currentText).toBe('Built real-time messaging pipeline.');
    });

    it('reports stale when user manually edited the target bullet text', () => {
      const sug = createAISuggestion({
        target: { section: 'experience', entityId: 'exp-101', field: 'bullet', bulletId: 'b-201' },
        originalText: 'Built real-time messaging pipeline.',
        suggestedText: 'Engineered real-time Kafka & WebSocket pipeline.'
      });

      // Resume has since been edited manually:
      const editedResume = {
        ...sampleResume,
        experience: [
          {
            ...sampleResume.experience[0],
            bullets: [
              { id: 'b-201', text: 'Built real-time messaging pipeline using Go and gRPC.' },
              sampleResume.experience[0].bullets[1]
            ]
          }
        ]
      };

      const staleness = checkSuggestionStaleness(sug, editedResume);
      expect(staleness.isStale).toBe(true);
      expect(staleness.reason).toBe('stale_target');
      expect(staleness.currentText).toBe('Built real-time messaging pipeline using Go and gRPC.');
    });

    it('reports stale if the target entity was deleted', () => {
      const sug = createAISuggestion({
        target: { section: 'experience', entityId: 'exp-101', field: 'bullet', bulletId: 'b-deleted' },
        originalText: 'Some text',
        suggestedText: 'Replacement'
      });

      const staleness = checkSuggestionStaleness(sug, sampleResume);
      expect(staleness.isStale).toBe(true);
      expect(staleness.reason).toBe('target_not_found');
    });
  });
});
