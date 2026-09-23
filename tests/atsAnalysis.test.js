import { describe, it, expect } from 'vitest';
import { createEmptyCanonicalResume } from '../src/models/canonicalResume.js';
import { runAtsAnalysis, calculateCategoryScore } from '../src/utils/atsAnalyzer.js';
import { ATS_SEVERITIES } from '../src/models/atsAnalysis.js';

describe('ATS Analysis Engine & Scoring (Batch 9)', () => {
  const solidCandidateResume = createEmptyCanonicalResume({
    basics: {
      name: 'Taylor Swift',
      email: 'taylor@example.com',
      phone: '+1 (555) 019-2834',
      location: 'New York, NY',
      links: ['https://linkedin.com/in/taylorswift']
    },
    skills: [
      {
        id: 'sk-1',
        category: 'Core Technologies',
        skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Docker', 'AWS']
      }
    ],
    experience: [
      {
        id: 'exp-1',
        position: 'Senior Software Engineer',
        company: 'CloudStream',
        startDate: '2021',
        endDate: '2024',
        bullets: [
          {
            id: 'b-1',
            text: 'Architected scalable microservices supporting 250,000 active web users, improving p99 latency by 32%.'
          },
          {
            id: 'b-2',
            text: 'Spearheaded migration to Docker container workflows, reducing CI pipeline deployment time by 40%.'
          }
        ]
      }
    ],
    education: [
      {
        id: 'edu-1',
        institution: 'NYU',
        degree: 'B.S.',
        field: 'Computer Science'
      }
    ]
  });

  describe('Deterministic Category & Overall Scoring', () => {
    it('calculates reproducible score for a well-structured resume without JD', async () => {
      const run1 = await runAtsAnalysis(solidCandidateResume);
      const run2 = await runAtsAnalysis(solidCandidateResume);

      // 100% reproducible
      expect(run1.overallScore).toBe(run2.overallScore);
      expect(run1.overallScore).toBeGreaterThanOrEqual(85);

      // Verify category scores
      expect(run1.categories.structure.score).toBe(100);
      expect(run1.categories.contact.score).toBe(100);
      expect(run1.categories.content.score).toBe(100);
      expect(run1.categories.experience.score).toBe(100);
      expect(run1.categories.formatting.score).toBe(100);
    });

    it('deducts transparently for errors, warnings, and opportunities', () => {
      const findings = [
        { severity: ATS_SEVERITIES.ERROR }, // -25
        { severity: ATS_SEVERITIES.WARNING }, // -10
        { severity: ATS_SEVERITIES.INFO } // -2
      ];
      const score = calculateCategoryScore(findings);
      expect(score).toBe(63); // 100 - 25 - 10 - 2 = 63
    });

    it('rebalances weights dynamically when JD is absent vs present', async () => {
      // 1. Without JD
      const noJdAnalysis = await runAtsAnalysis(solidCandidateResume);
      expect(noJdAnalysis.metadata.hasJobDescription).toBe(false);

      // 2. With JD matching perfectly
      const matchingJd = `
Requirements:
- Strong experience with React and TypeScript.
- Hands-on with Docker and PostgreSQL.
- 3+ years software development experience.
`;
      const withJdAnalysis = await runAtsAnalysis(solidCandidateResume, { jobDescription: matchingJd });
      expect(withJdAnalysis.metadata.hasJobDescription).toBe(true);
      expect(withJdAnalysis.categories.keywords.findings.length).toBe(0);
      expect(withJdAnalysis.categories.keywords.score).toBe(100);
    });
  });

  describe('Separation of Concerns: Resume Quality vs. Job Description Fit', () => {
    it('demonstrates high resume readiness even when target JD alignment is low', async () => {
      // JD is completely orthogonal: requires Go, Kubernetes, Kafka, Rust
      const mismatchedJd = `
Requirements:
- 5+ years of systems programming in Go and Rust.
- Deep expertise in Apache Kafka and Kubernetes operators.
- Master's degree in Electrical Engineering.
`;
      const matchWithMismatchedJd = await runAtsAnalysis(solidCandidateResume, { jobDescription: mismatchedJd });

      // Structure and contact remain 100%
      expect(matchWithMismatchedJd.categories.structure.score).toBe(100);
      expect(matchWithMismatchedJd.categories.contact.score).toBe(100);

      // Keywords category captures missing skills
      expect(matchWithMismatchedJd.categories.keywords.findings.length).toBeGreaterThan(0);
      expect(matchWithMismatchedJd.categories.keywords.score).toBeLessThan(100);

      // The distinction is kept visible in categories
      expect(matchWithMismatchedJd.categories.keywords.score).toBeLessThan(matchWithMismatchedJd.categories.structure.score);
    });
  });
});
