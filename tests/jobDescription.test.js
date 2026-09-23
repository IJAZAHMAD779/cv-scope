import { describe, it, expect } from 'vitest';
import {
  parseJobDescription,
  resolveTechAlias,
  extractExperienceRequirements,
  extractEducationRequirements
} from '../src/utils/jobDescriptionParser.js';

describe('Job Description Parser & Normalization (Batch 8)', () => {
  describe('Technology Alias Normalization', () => {
    it('normalizes common tech variations to canonical identifiers', () => {
      expect(resolveTechAlias('React.js')).toBe('react');
      expect(resolveTechAlias('ReactJS')).toBe('react');
      expect(resolveTechAlias('react')).toBe('react');

      expect(resolveTechAlias('Node.js')).toBe('node.js');
      expect(resolveTechAlias('NodeJS')).toBe('node.js');
      expect(resolveTechAlias('node')).toBe('node.js');

      expect(resolveTechAlias('JS')).toBe('javascript');
      expect(resolveTechAlias('JavaScript')).toBe('javascript');

      expect(resolveTechAlias('TS')).toBe('typescript');
      expect(resolveTechAlias('TypeScript')).toBe('typescript');

      expect(resolveTechAlias('PostgreSQL')).toBe('postgresql');
      expect(resolveTechAlias('Postgres')).toBe('postgresql');
      expect(resolveTechAlias('psql')).toBe('postgresql');

      expect(resolveTechAlias('AWS')).toBe('aws');
      expect(resolveTechAlias('Amazon Web Services')).toBe('aws');

      expect(resolveTechAlias('REST API')).toBe('rest_api');
      expect(resolveTechAlias('RESTful APIs')).toBe('rest_api');
      expect(resolveTechAlias('HTTP APIs')).toBe('rest_api');

      expect(resolveTechAlias('Docker')).toBe('docker');
      expect(resolveTechAlias('containerization')).toBe('docker');

      expect(resolveTechAlias('K8s')).toBe('kubernetes');
      expect(resolveTechAlias('Kubernetes')).toBe('kubernetes');
    });

    it('returns lowercase trimmed string when alias is not recognized', () => {
      expect(resolveTechAlias('UncommonFramework')).toBe('uncommonframework');
      expect(resolveTechAlias('')).toBe('');
      expect(resolveTechAlias(null)).toBe('');
    });
  });

  describe('Experience & Education Requirements Extraction', () => {
    it('extracts required years of experience from various patterns', () => {
      expect(extractExperienceRequirements('3+ years of experience with React').minYears).toBe(3);
      expect(extractExperienceRequirements('Requires minimum of 5 years software engineering experience').minYears).toBe(5);
      expect(extractExperienceRequirements('5-7 years of professional experience').minYears).toBe(5);
      expect(extractExperienceRequirements('No minimum duration specified').minYears).toBe(0);
    });

    it('extracts degree requirements from text', () => {
      const bachelors = extractEducationRequirements("Bachelor's degree in Computer Science or related field");
      expect(bachelors.degreeLevel).toBe("Bachelor's");
      expect(bachelors.field).toContain('Computer Science');

      const masters = extractEducationRequirements('Master’s in Computer Science preferred');
      expect(masters.degreeLevel).toBe("Master's");

      const none = extractEducationRequirements('Self-taught developers welcome');
      expect(none.degreeLevel).toBe('');
    });
  });

  describe('Structured Job Description Parsing', () => {
    const sampleJdText = `Senior Full-Stack Engineer
Acme Innovations

About the Role:
We are looking for a Senior Full-Stack Engineer to lead our cloud application team.

Responsibilities:
- Build scalable web interfaces and backend microservices.
- Lead architecture design reviews for new features.
- Maintain CI/CD release pipelines and automated test suites.

Requirements:
- 4+ years of professional software development experience.
- Strong proficiency in React, TypeScript, and Node.js.
- Experience designing and consuming REST APIs.
- Hands-on experience with Docker and PostgreSQL.
- Bachelor's degree in Computer Science or equivalent.

Preferred Qualifications:
- Experience with AWS and Kubernetes.
- Familiarity with GraphQL and Redis caching.
`;

    it('parses structured sections, skills, tools, and experience requirements', () => {
      const jd = parseJobDescription(sampleJdText);

      expect(jd.title).toBe('Senior Full-Stack Engineer');
      expect(jd.company).toBe('Acme Innovations');

      // Experience requirement
      expect(jd.experienceRequirements.minYears).toBe(4);
      expect(jd.experienceRequirements.text).toContain('4+ years');

      // Education requirement
      expect(jd.educationRequirements.degreeLevel).toBe("Bachelor's");

      // Extracted skills
      const skillNames = jd.skills.map((s) => s.normalizedName);
      expect(skillNames).toContain('react');
      expect(skillNames).toContain('typescript');
      expect(skillNames).toContain('node.js');
      expect(skillNames).toContain('rest_api');
      expect(skillNames).toContain('docker');
      expect(skillNames).toContain('postgresql');
      expect(skillNames).toContain('aws');
      expect(skillNames).toContain('kubernetes');

      // Section separation
      expect(jd.responsibilities.length).toBeGreaterThanOrEqual(2);
      expect(jd.requiredQualifications.length).toBeGreaterThanOrEqual(3);
      expect(jd.preferredQualifications.length).toBeGreaterThanOrEqual(1);
    });

    it('defensively handles empty or invalid inputs', () => {
      const empty = parseJobDescription('');
      expect(empty.rawText).toBe('');
      expect(empty.skills).toEqual([]);
      expect(empty.experienceRequirements.minYears).toBe(0);

      const nullJd = parseJobDescription(null);
      expect(nullJd.rawText).toBe('');
    });
  });
});
