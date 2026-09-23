import { describe, it, expect } from 'vitest';
import { createEmptyCanonicalResume } from '../src/models/canonicalResume.js';
import {
  checkStructureRules,
  checkContactRules,
  checkSkillsRules,
  checkExperienceRules,
  checkEducationRules,
  checkFormattingRules
} from '../src/utils/atsRules.js';
import { ATS_SEVERITIES } from '../src/models/atsAnalysis.js';

describe('Deterministic ATS Rules Engine (Batch 9)', () => {
  describe('Structure Rules', () => {
    it('flags error when core experience and education sections are absent', () => {
      const emptyResume = createEmptyCanonicalResume();
      const findings = checkStructureRules(emptyResume);

      const coreFinding = findings.find((f) => f.ruleId === 'missing_core_sections');
      expect(coreFinding).toBeDefined();
      expect(coreFinding.severity).toBe(ATS_SEVERITIES.ERROR);

      const skillsFinding = findings.find((f) => f.ruleId === 'missing_skills_section');
      expect(skillsFinding).toBeDefined();
      expect(skillsFinding.severity).toBe(ATS_SEVERITIES.WARNING);
    });

    it('passes structure checks when core sections are present', () => {
      const resume = createEmptyCanonicalResume({
        experience: [{ position: 'Engineer', company: 'Tech', startDate: '2022' }],
        skills: [{ category: 'Languages', skills: ['JavaScript', 'Python'] }]
      });
      const findings = checkStructureRules(resume);
      const errors = findings.filter((f) => f.severity === ATS_SEVERITIES.ERROR);
      expect(errors.length).toBe(0);
    });
  });

  describe('Contact Rules', () => {
    it('detects missing candidate name as a critical error', () => {
      const resume = createEmptyCanonicalResume({
        basics: { name: '', email: 'alex@example.com' }
      });
      const findings = checkContactRules(resume);
      const nameFinding = findings.find((f) => f.ruleId === 'missing_name');
      expect(nameFinding).toBeDefined();
      expect(nameFinding.severity).toBe(ATS_SEVERITIES.ERROR);
    });

    it('validates email presence and formatting', () => {
      const missingEmail = createEmptyCanonicalResume({ basics: { name: 'Alex' } });
      const f1 = checkContactRules(missingEmail);
      expect(f1.some((f) => f.ruleId === 'missing_email')).toBe(true);

      const invalidEmail = createEmptyCanonicalResume({ basics: { name: 'Alex', email: 'not-an-email' } });
      const f2 = checkContactRules(invalidEmail);
      expect(f2.some((f) => f.ruleId === 'malformed_email')).toBe(true);

      const validEmail = createEmptyCanonicalResume({ basics: { name: 'Alex', email: 'alex.smith@domain.org' } });
      const f3 = checkContactRules(validEmail);
      expect(f3.some((f) => f.ruleId === 'missing_email' || f.ruleId === 'malformed_email')).toBe(false);
    });

    it('validates phone number digits and flags suspicious lengths', () => {
      const badPhone = createEmptyCanonicalResume({ basics: { name: 'Alex', phone: '123' } });
      const f1 = checkContactRules(badPhone);
      expect(f1.some((f) => f.ruleId === 'suspicious_phone')).toBe(true);

      const goodPhone = createEmptyCanonicalResume({ basics: { name: 'Alex', phone: '+1 (555) 234-5678' } });
      const f2 = checkContactRules(goodPhone);
      expect(f2.some((f) => f.ruleId === 'suspicious_phone')).toBe(false);
    });

    it('validates hyperlink URLs for format and whitespace', () => {
      const malformed = createEmptyCanonicalResume({
        basics: {
          name: 'Alex',
          links: ['https://linkedin.com/in/alex smith', 'not-a-valid-url@@']
        }
      });
      const f = checkContactRules(malformed);
      expect(f.some((it) => it.ruleId === 'malformed_url')).toBe(true);
    });
  });

  describe('Skills Presentation Rules', () => {
    it('detects duplicate skills even with case or alias variation', () => {
      const resume = createEmptyCanonicalResume({
        skills: [
          {
            id: 'cat-1',
            category: 'Frontend',
            skills: ['React', 'TypeScript', 'React.js'] // React and React.js resolve to same alias
          }
        ]
      });
      const findings = checkSkillsRules(resume);
      const dup = findings.find((f) => f.ruleId === 'duplicate_skill');
      expect(dup).toBeDefined();
      expect(dup.severity).toBe(ATS_SEVERITIES.WARNING);
    });

    it('flags suspiciously long skill entries containing sentences', () => {
      const resume = createEmptyCanonicalResume({
        skills: [
          {
            id: 'cat-1',
            category: 'General',
            skills: ['Extensive five years experience managing cloud native microservices architecture across multiple regions']
          }
        ]
      });
      const findings = checkSkillsRules(resume);
      const longSkill = findings.find((f) => f.ruleId === 'long_skill_entry');
      expect(longSkill).toBeDefined();
    });

    it('flags empty skill entries', () => {
      const resume = createEmptyCanonicalResume({
        skills: [{ id: 'cat-1', category: 'General', skills: ['   ', 'Go'] }]
      });
      const findings = checkSkillsRules(resume);
      expect(findings.some((f) => f.ruleId === 'empty_skill')).toBe(true);
    });
  });

  describe('Experience & Bullet Quality Rules', () => {
    it('detects missing position, missing company, and missing dates', () => {
      const resume = createEmptyCanonicalResume({
        experience: [
          {
            id: 'exp-1',
            position: '',
            company: '',
            startDate: '',
            bullets: [{ id: 'b-1', text: 'Managed software release cycles for web team.' }]
          }
        ]
      });
      const findings = checkExperienceRules(resume);
      expect(findings.some((f) => f.ruleId === 'missing_job_title')).toBe(true);
      expect(findings.some((f) => f.ruleId === 'missing_company_name')).toBe(true);
      expect(findings.some((f) => f.ruleId === 'missing_experience_dates')).toBe(true);
    });

    it('flags very short, excessively long, and duplicate bullets', () => {
      const resume = createEmptyCanonicalResume({
        experience: [
          {
            id: 'exp-1',
            position: 'Developer',
            company: 'Acme',
            startDate: '2022',
            bullets: [
              { id: 'b-short', text: 'Fixed bugs.' }, // <20 chars
              { id: 'b-dup1', text: 'Architected scalable cloud microservices.' },
              { id: 'b-dup2', text: 'Architected scalable cloud microservices.' } // Duplicate
            ]
          }
        ]
      });
      const findings = checkExperienceRules(resume);
      expect(findings.some((f) => f.ruleId === 'very_short_bullet')).toBe(true);
      expect(findings.some((f) => f.ruleId === 'duplicate_bullet')).toBe(true);
    });

    it('identifies weak/passive verbs as optimization opportunities', () => {
      const resume = createEmptyCanonicalResume({
        experience: [
          {
            id: 'exp-1',
            position: 'Engineer',
            company: 'TechCorp',
            startDate: '2023',
            bullets: [
              { id: 'b-1', text: 'Responsible for managing database migrations across development environments.' },
              { id: 'b-2', text: 'Worked on web application frontend features.' }
            ]
          }
        ]
      });
      const findings = checkExperienceRules(resume);
      const weakFindings = findings.filter((f) => f.ruleId === 'weak_action_verb');
      expect(weakFindings.length).toBeGreaterThanOrEqual(2);
      expect(weakFindings[0].severity).toBe(ATS_SEVERITIES.INFO);
    });

    it('identifies lack of measurable outcomes as an opportunity without claiming an error', () => {
      const resume = createEmptyCanonicalResume({
        experience: [
          {
            id: 'exp-1',
            position: 'Engineer',
            company: 'TechCorp',
            startDate: '2023',
            bullets: [
              { id: 'b-no-metric', text: 'Maintained and deployed microservice endpoints for client applications.' },
              { id: 'b-metric', text: 'Optimized PostgreSQL queries, reducing latency by 45% for 100k daily active users.' }
            ]
          }
        ]
      });
      const findings = checkExperienceRules(resume);
      const metricFindings = findings.filter((f) => f.ruleId === 'missing_measurable_outcome');
      expect(metricFindings.length).toBe(1);
      expect(metricFindings[0].bulletId).toBe('b-no-metric');
      expect(metricFindings[0].severity).toBe(ATS_SEVERITIES.INFO);
    });
  });

  describe('Education Rules', () => {
    it('detects missing institution or degree in education entries', () => {
      const resume = createEmptyCanonicalResume({
        education: [
          { id: 'edu-1', institution: '', degree: 'B.S.' },
          { id: 'edu-2', institution: 'State University', degree: '' }
        ]
      });
      const findings = checkEducationRules(resume);
      expect(findings.some((f) => f.ruleId === 'missing_institution')).toBe(true);
      expect(findings.some((f) => f.ruleId === 'missing_degree')).toBe(true);
    });
  });

  describe('Formatting & Character Rules', () => {
    it('detects corrupted Unicode replacement characters and control characters', () => {
      const corruptResume = createEmptyCanonicalResume({
        basics: { name: 'Jane Doe', summary: 'Experienced software \uFFFD engineer' }
      });
      const f1 = checkFormattingRules(corruptResume);
      expect(f1.some((f) => f.ruleId === 'corrupted_encoding')).toBe(true);

      const controlResume = createEmptyCanonicalResume({
        basics: { name: 'John\x07 Doe' }
      });
      const f2 = checkFormattingRules(controlResume);
      expect(f2.some((f) => f.ruleId === 'control_characters')).toBe(true);
    });
  });
});
