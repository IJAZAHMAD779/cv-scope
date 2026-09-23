import { describe, it, expect } from 'vitest';
import {
  matchJobDescription,
  calculateTotalExperienceYears
} from '../src/utils/jobDescriptionMatcher.js';
import { createEmptyCanonicalResume } from '../src/models/canonicalResume.js';

describe('Job Description Matcher (Batch 8)', () => {
  const sampleCandidateResume = createEmptyCanonicalResume({
    basics: {
      name: 'Jordan Lee',
      email: 'jordan@example.com'
    },
    skills: [
      {
        id: 'sk-1',
        category: 'Frontend',
        skills: ['React', 'TypeScript', 'HTML/CSS']
      },
      {
        id: 'sk-2',
        category: 'Backend & Databases',
        skills: ['NodeJS', 'Postgres']
      }
    ],
    experience: [
      {
        id: 'exp-1',
        company: 'CloudWorks',
        position: 'Software Engineer',
        startDate: '2023',
        endDate: '2024',
        bullets: [
          {
            id: 'b-1',
            text: 'Developed scalable backend microservices and exposed HTTP APIs for web clients.'
          },
          {
            id: 'b-2',
            text: 'Managed Docker container images and deployed to staging clusters.'
          }
        ]
      }
    ],
    education: [
      {
        id: 'edu-1',
        institution: 'Georgia Tech',
        degree: 'B.S.',
        field: 'Computer Science'
      }
    ]
  });

  describe('Skill Matching & Alias Resolution', () => {
    it('matches skills directly and via aliases against canonical resume', () => {
      const jd = `
Requirements:
- Strong knowledge of React.js and TypeScript.
- Hands-on experience with Node.js and PostgreSQL.
- Experience with Docker.
`;
      const match = matchJobDescription(sampleCandidateResume, jd);

      const matchedNames = match.matchedSkills.map((s) => s.canonicalName);
      expect(matchedNames).toContain('react');
      expect(matchedNames).toContain('typescript');
      expect(matchedNames).toContain('node.js');
      expect(matchedNames).toContain('postgresql');
      expect(matchedNames).toContain('docker');

      // Verify evidence location was captured
      const dockerEvidence = match.matchedSkills.find((s) => s.canonicalName === 'docker');
      expect(dockerEvidence.evidence.section).toBe('experience');
      expect(dockerEvidence.evidence.entityId).toBe('exp-1');
      expect(dockerEvidence.evidence.bulletId).toBe('b-2');
    });

    it('identifies verified missing skills not present anywhere in resume', () => {
      const jd = `
Requirements:
- React and TypeScript.
- Python and Golang.
- Kubernetes and Terraform.
`;
      const match = matchJobDescription(sampleCandidateResume, jd);

      const missingNames = match.missingSkills.map((s) => s.name);
      expect(missingNames).toContain('python');
      expect(missingNames).toContain('go');
      expect(missingNames).toContain('kubernetes');
    });
  });

  describe('Partial Semantic Evidence (Keyword vs Skill vs Qualification)', () => {
    it('detects partial semantic evidence when exact phrase is absent but underlying competency is demonstrated', () => {
      const jd = `
Requirements:
- Experience designing and building REST APIs.
`;
      const match = matchJobDescription(sampleCandidateResume, jd);

      // Candidate has "HTTP APIs for web clients" in experience bullets
      // Should NOT be marked as completely missing skill; should be captured in partialMatches
      expect(match.partialMatches.length).toBeGreaterThanOrEqual(1);
      const partial = match.partialMatches.find((p) => p.jdRequirement === 'rest_api' || p.jdRequirement.includes('rest'));
      expect(partial).toBeDefined();
      expect(partial.resumeEvidence).toContain('HTTP APIs');
      expect(partial.reason).toContain('demonstrates related competency');

      // Should not be in missingSkills
      const missingNames = match.missingSkills.map((s) => s.name);
      expect(missingNames).not.toContain('rest_api');
    });
  });

  describe('Experience Duration & Qualification Gap Analysis', () => {
    it('calculates candidate professional experience duration correctly', () => {
      const exp1 = [{ startDate: '2020', endDate: '2023' }];
      expect(calculateTotalExperienceYears(exp1)).toBe(3);

      const exp2 = [{ startDate: '2022', isCurrent: true }];
      const currentYear = new Date().getFullYear();
      expect(calculateTotalExperienceYears(exp2)).toBe(currentYear - 2022);
    });

    it('identifies genuine experience gap when candidate duration falls short of JD minimum', () => {
      const jd = `
Senior Platform Architect
Requirements:
- 5+ years of software development experience.
`;
      // Sample candidate has 1 year (2023 - 2024)
      const match = matchJobDescription(sampleCandidateResume, jd);

      expect(match.experienceAnalysis.requiredYears).toBe(5);
      expect(match.experienceAnalysis.actualYears).toBe(1);
      expect(match.experienceAnalysis.met).toBe(false);
      expect(match.experienceAnalysis.gapYears).toBe(4);
      expect(match.experienceAnalysis.details).toContain('Potential experience gap');
    });

    it('confirms experience met when candidate duration meets or exceeds requirement', () => {
      const seniorResume = createEmptyCanonicalResume({
        experience: [
          { startDate: '2016', endDate: '2020' }, // 4 yrs
          { startDate: '2020', endDate: '2023' }  // 3 yrs = total 7 yrs
        ]
      });

      const jd = `
Requirements:
- 4+ years of professional engineering experience.
`;
      const match = matchJobDescription(seniorResume, jd);
      expect(match.experienceAnalysis.met).toBe(true);
      expect(match.experienceAnalysis.gapYears).toBe(0);
      expect(match.experienceAnalysis.details).toContain('Meets or exceeds');
    });
  });

  describe('Defensive Edge Cases', () => {
    it('handles empty canonical resume or empty JD safely', () => {
      const emptyResumeMatch = matchJobDescription(null, 'React developer');
      expect(emptyResumeMatch.overallScore).toBe(0);
      expect(emptyResumeMatch.warnings.length).toBeGreaterThan(0);

      const emptyJdMatch = matchJobDescription(sampleCandidateResume, '');
      expect(emptyJdMatch.overallScore).toBe(0);
      expect(emptyJdMatch.matchedSkills).toEqual([]);
    });
  });
});
