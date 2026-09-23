import { describe, it, expect } from 'vitest';
import {
  createAISuggestion,
  mapRewriteSuggestionsToCanonical,
  SUGGESTION_STATUS,
  SUGGESTION_TYPE
} from '../src/models/aiSuggestion';
import { createEmptyCanonicalResume } from '../src/models/canonicalResume';

describe('AISuggestion Model & Canonical Adapter', () => {
  const sampleResume = createEmptyCanonicalResume({
    basics: {
      name: 'Jane Doe',
      email: 'jane@example.com'
    },
    summary: {
      text: 'Experienced software engineer focused on cloud platforms.'
    },
    experience: [
      {
        id: 'exp-1',
        company: 'CloudCorp',
        position: 'Backend Engineer',
        bullets: [
          { id: 'b-1', text: 'Managed database migrations and server setups.' },
          { id: 'b-2', text: 'Wrote unit tests for internal services.' }
        ]
      },
      {
        id: 'exp-2',
        company: 'DataCo',
        position: 'Junior Developer',
        bullets: [
          { id: 'b-3', text: 'Built internal reporting dashboards in React.' }
        ]
      }
    ],
    projects: [
      {
        id: 'proj-1',
        name: 'OpenSource Tool',
        bullets: [
          { id: 'b-proj-1', text: 'Created CLI tool for log inspection.' }
        ]
      }
    ]
  });

  describe('createAISuggestion factory', () => {
    it('creates a well-formed suggestion with defaults', () => {
      const sug = createAISuggestion({
        target: {
          section: 'experience',
          entityId: 'exp-1',
          field: 'bullet',
          bulletId: 'b-1'
        },
        originalText: 'Managed database migrations and server setups.',
        suggestedText: 'Architected and executed 12+ zero-downtime database migrations.'
      });

      expect(sug.id).toMatch(/^sug-/);
      expect(sug.type).toBe(SUGGESTION_TYPE.REWRITE);
      expect(sug.status).toBe(SUGGESTION_STATUS.PENDING);
      expect(sug.confidence).toBeNull();
      expect(sug.target.section).toBe('experience');
      expect(sug.target.bulletId).toBe('b-1');
      expect(sug.suggestedText).toContain('zero-downtime');
    });
  });

  describe('mapRewriteSuggestionsToCanonical adapter', () => {
    it('deterministically binds rewrite suggestions to canonical bullets using stable IDs', () => {
      const rawRewrites = [
        {
          original: 'Managed database migrations and server setups.',
          improved: 'Orchestrated 15+ zero-downtime PostgreSQL migrations reducing deployment latency by 40%.',
          reason: 'Quantifies impact and specifies database technology.'
        }
      ];

      const mapped = mapRewriteSuggestionsToCanonical(rawRewrites, sampleResume);
      expect(mapped).toHaveLength(1);

      const sug = mapped[0];
      expect(sug.target).toEqual({
        section: 'experience',
        entityId: 'exp-1',
        field: 'bullet',
        bulletId: 'b-1'
      });
      expect(sug.originalText).toBe('Managed database migrations and server setups.');
      expect(sug.suggestedText).toBe('Orchestrated 15+ zero-downtime PostgreSQL migrations reducing deployment latency by 40%.');
      expect(sug.status).toBe(SUGGESTION_STATUS.PENDING);
      expect(sug.context).toContain('CloudCorp');
    });

    it('matches project bullets and summary if targeted', () => {
      const rawRewrites = [
        {
          original: 'Created CLI tool for log inspection.',
          improved: 'Developed Rust CLI tool adopted by 200+ engineers for rapid log parsing.',
          reason: 'Highlights language and adoption.'
        },
        {
          original: 'Experienced software engineer focused on cloud platforms.',
          improved: 'Results-driven Cloud Engineer with 5+ years scaling distributed microservices.',
          reason: 'Sharper executive positioning.'
        }
      ];

      const mapped = mapRewriteSuggestionsToCanonical(rawRewrites, sampleResume);
      expect(mapped).toHaveLength(2);

      const projSug = mapped.find((s) => s.target.section === 'projects');
      expect(projSug).toBeDefined();
      expect(projSug.target.entityId).toBe('proj-1');
      expect(projSug.target.bulletId).toBe('b-proj-1');

      const sumSug = mapped.find((s) => s.target.section === 'summary');
      expect(sumSug).toBeDefined();
      expect(sumSug.target.field).toBe('summary');
    });

    it('prevents duplicate pending suggestions on the same target with identical suggested text', () => {
      const duplicateRewrites = [
        {
          original: 'Built internal reporting dashboards in React.',
          improved: 'Engineered high-performance React analytics dashboard serving 1,000+ daily active users.',
          reason: 'Adds user metric.'
        },
        {
          original: 'Built internal reporting dashboards in React.',
          improved: 'Engineered high-performance React analytics dashboard serving 1,000+ daily active users.',
          reason: 'Duplicate suggestion from another pass.'
        }
      ];

      const mapped = mapRewriteSuggestionsToCanonical(duplicateRewrites, sampleResume);
      expect(mapped).toHaveLength(1);
    });

    it('ignores completely unmatchable items without forging fake IDs', () => {
      const unmatchable = [
        {
          original: 'Completely unfindable bullet text that does not exist anywhere in the resume.',
          improved: 'Invented text.'
        }
      ];

      const mapped = mapRewriteSuggestionsToCanonical(unmatchable, sampleResume);
      expect(mapped).toHaveLength(0);
    });

    it('returns empty array when input is invalid or resume is missing', () => {
      expect(mapRewriteSuggestionsToCanonical(null, sampleResume)).toEqual([]);
      expect(mapRewriteSuggestionsToCanonical([], sampleResume)).toEqual([]);
      expect(mapRewriteSuggestionsToCanonical([{ original: 'x', improved: 'y' }], null)).toEqual([]);
    });
  });
});
