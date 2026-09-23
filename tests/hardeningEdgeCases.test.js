import { describe, it, expect } from 'vitest';
import { parseToCanonicalResume } from '../src/utils/resumeParser.js';
import {
  createEmptyCanonicalResume,
  createExperienceEntry,
  validateCanonicalResume,
  normalizeCanonicalResume
} from '../src/models/canonicalResume.js';
import { runAtsAnalysis } from '../src/utils/atsAnalyzer.js';
import { matchJobDescription } from '../src/utils/jobDescriptionMatcher.js';
import { createResumeRenderModel } from '../src/renderers/resume/resumeRenderModel.js';
import { renderResumePlainText } from '../src/renderers/resume/renderResumePlainText.js';
import { renderResumeHtml } from '../src/renderers/resume/renderResumeHtml.js';
import { generateJakeLatex } from '../src/renderers/latex/jakesResumeRenderer.js';
import { escapeLatex } from '../src/renderers/latex/latexEscaping.js';

describe('Batch 11 — Hardening & Edge-Case QA Suite', () => {

  // ===========================================================================
  // 5. RESUME PARSER QA (Cases A - E)
  // ===========================================================================
  describe('5. Resume Parser QA', () => {
    it('Case A — Minimal resume does not crash and produces valid canonical model', async () => {
      const minimalText = `
John Doe
john@example.com

Skills
JavaScript
React
`;
      const resume = parseToCanonicalResume(minimalText);
      expect(resume).toBeDefined();
      expect(resume.basics.name).toBe('John Doe');
      expect(resume.basics.email).toBe('john@example.com');

      const validation = validateCanonicalResume(resume);
      expect(validation.isValid).toBe(true);

      // Verify ATS analysis runs and reports missing core sections without throwing
      const ats = await runAtsAnalysis(resume);
      expect(ats).toBeDefined();
      expect(ats.overallScore).toBeGreaterThan(0);
      expect(ats.findings.some(f => f.ruleId === 'missing_core_sections')).toBe(true);
    });

    it('Case B — Resume with only experience produces valid canonical representation and reports missing sections', async () => {
      const experienceOnlyText = `
Jane Smith

Experience
Frontend Developer - ABC Company
2024 - Present
- Built React applications
- Implemented high-performance state management
`;
      const resume = parseToCanonicalResume(experienceOnlyText);
      expect(resume.basics.name).toBe('Jane Smith');
      expect(resume.experience.length).toBe(1);
      expect(resume.experience[0].company).toBe('ABC Company');
      expect(resume.experience[0].role).toBe('Frontend Developer');
      expect(resume.experience[0].bullets.length).toBe(2);

      const validation = validateCanonicalResume(resume);
      expect(validation.isValid).toBe(true);

      // ATS analysis reports missing contact details and missing skills without crashing
      const ats = await runAtsAnalysis(resume);
      expect(ats.findings.some(f => f.ruleId === 'missing_email')).toBe(true);
      expect(ats.findings.some(f => f.ruleId === 'missing_skills_section')).toBe(true);
    });

    it('Case C — Resume with unusual/unrecognizable headings degrades gracefully into custom sections without hallucinating', () => {
      const unusualText = `
Alex Mercer
alex@mercer.dev

WHERE I EXCEL
Rapid prototyping under strict latency requirements.
Architecting distributed event streaming pipelines.

MY JOURNEY
Staff Engineer at Titan Labs (2020 - 2024)
- Led modernization of legacy service architecture
`;
      const resume = parseToCanonicalResume(unusualText);
      expect(resume.basics.name).toBe('Alex Mercer');
      expect(resume.basics.email).toBe('alex@mercer.dev');

      // The parser should classify "WHERE I EXCEL" and "MY JOURNEY" as custom or experience
      // without inventing fictional education or certifications
      expect(resume.education.length).toBe(0);
      expect(resume.certifications.length).toBe(0);

      const customOrExp = [...resume.customSections, ...resume.experience];
      expect(customOrExp.length).toBeGreaterThanOrEqual(1);

      const renderModel = createResumeRenderModel(resume);
      expect(renderModel.sections.length).toBeGreaterThan(0);
    });

    it('Case D — Duplicate headings append and merge without overwriting or corruption', () => {
      const duplicateHeadingsText = `
Devon Vance
devon@example.io

Experience
Systems Engineer - Alpha Corp
2020 - 2022
- Maintained core telemetry infrastructure

Experience
Principal Architect - Beta Cloud
2022 - Present
- Led multi-region deployment orchestration

Skills
Go, Kubernetes

Skills
Python, Terraform
`;
      const resume = parseToCanonicalResume(duplicateHeadingsText);
      // Both experience blocks should survive
      expect(resume.experience.length).toBe(2);
      expect(resume.experience[0].company).toBe('Alpha Corp');
      expect(resume.experience[1].company).toBe('Beta Cloud');

      // Both skills blocks should survive
      expect(resume.skills.length).toBe(2);
      const allSkills = resume.skills.flatMap(s => s.skills.map(k => typeof k === 'string' ? k : k.name));
      expect(allSkills).toContain('Go');
      expect(allSkills).toContain('Kubernetes');
      expect(allSkills).toContain('Python');
      expect(allSkills).toContain('Terraform');
    });

    it('Case E — Duplicate bullets under different jobs receive distinct stable IDs', () => {
      const exp1 = createExperienceEntry({
        id: 'exp-alpha',
        company: 'Alpha Corp',
        role: 'Developer',
        bullets: ['Managed production database migrations']
      });

      const exp2 = createExperienceEntry({
        id: 'exp-beta',
        company: 'Beta Inc',
        role: 'Lead Engineer',
        bullets: ['Managed production database migrations']
      });

      expect(exp1.bullets[0].text).toBe(exp2.bullets[0].text);
      expect(exp1.bullets[0].id).not.toBe(exp2.bullets[0].id);
    });
  });

  // ===========================================================================
  // 6. UNICODE QA
  // ===========================================================================
  describe('6. Unicode & International Character QA', () => {
    const unicodeResume = createEmptyCanonicalResume({
      basics: {
        name: 'José García (اعجاز احمد / 李华)',
        email: 'jose.garcia@müller-solutions.de',
        phone: '+34 912 345 678',
        location: 'München, Deutschland',
        linkedin: 'https://linkedin.com/in/jose-garcía'
      },
      summary: {
        id: 'sum_unicode',
        text: 'Senior Engineer specializing in C++ / C# and Node.js — REST APIs. “Delivering robust software since 2015”. 🚀'
      },
      skills: [
        {
          id: 'sk_1',
          category: 'Languages & Tools',
          skills: ['C++', 'C#', 'Node.js', 'Python', 'Go', 'Docker']
        }
      ],
      experience: [
        {
          id: 'exp_1',
          company: 'Müller & Söhne GmbH — Digital',
          role: 'Lead Software Ingenieur (مهندس برمجيات)',
          startDate: '2020',
          endDate: 'Present',
          isCurrent: true,
          location: 'Zürich, Schweiz',
          bullets: [
            {
              id: 'b_u1',
              text: 'Modernized core payment gateway: improved latency by 35% with zero-downtime cutover — serving 2M+ users.'
            },
            {
              id: 'b_u2',
              text: 'Authored engineering standards handbook; eliminated encoding glitches & replacement characters (\u00A0 non-breaking spaces handled cleanly).'
            }
          ]
        }
      ]
    });

    it('preserves international Unicode characters in plain text rendering', () => {
      const plain = renderResumePlainText(unicodeResume);
      expect(plain).toContain('José García (اعجاز احمد / 李华)');
      expect(plain).toContain('Müller & Söhne GmbH — Digital');
      expect(plain).toContain('Lead Software Ingenieur (مهندس برمجيات)');
      expect(plain).toContain('Node.js — REST APIs');
      expect(plain).toContain('“Delivering robust software since 2015”. 🚀');
    });

    it('escapes HTML without stripping Unicode characters or emojis', () => {
      const html = renderResumeHtml(unicodeResume);
      expect(html).toContain('José García (اعجاز احمد / 李华)');
      expect(html).toContain('Müller &amp; Söhne GmbH — Digital');
      expect(html).toContain('Lead Software Ingenieur (مهندس برمجيات)');
      expect(html).toContain('🚀');
      expect(html).not.toContain('<script>');
    });

    it('handles special LaTeX characters, smart quotes, and dashes safely', () => {
      const rawText = 'C++ & C# / Müller & Sons: “50% faster” — Node.js / $100k+ budget #1';
      const escaped = escapeLatex(rawText);

      expect(escaped).toContain('\\&');
      expect(escaped).toContain('\\%');
      expect(escaped).toContain('\\$');
      expect(escaped).toContain('\\#');
      expect(escaped).toContain('---'); // em-dash
      expect(escaped).toContain('Müller'); // Accent preserved
      expect(escaped).toContain('"50\\% faster"'); // Smart quotes normalized
    });

    it('compiles Jake LaTeX with Unicode characters without throwing', () => {
      const latex = generateJakeLatex(unicodeResume);
      expect(latex).toContain('José');
      expect(latex).toContain('\\&');
      expect(latex).toContain('\\documentclass');
      expect(latex).toContain('\\end{document}');
    });

    it('ATS analysis does not flag valid Unicode names or non-breaking spaces as corrupt', async () => {
      const ats = await runAtsAnalysis(unicodeResume);
      expect(ats.findings.some(f => f.ruleId === 'corrupted_encoding')).toBe(false);
      expect(ats.findings.some(f => f.ruleId === 'control_characters')).toBe(false);
    });
  });

  // ===========================================================================
  // 7. LONG CONTENT & EXTREME BOUNDARY QA
  // ===========================================================================
  describe('7. Long Content & Extreme Boundary QA', () => {
    it('handles extreme entity sizes without crash or truncation', () => {
      const longName = 'Dr. ' + 'Alexander '.repeat(20) + 'Montgomery-Smith';
      const longCompany = 'Enterprise Solutions International '.repeat(10);
      const longTitle = 'Chief Principal Senior Executive Vice President of Distributed Systems '.repeat(5);
      const longBullet = 'Engineered high-throughput event processing architecture '.repeat(40) + 'achieving 99.999% uptime.';
      const longUrl = 'https://subdomain.company.domain.example.com/' + 'long-path-segment/'.repeat(25) + 'resource';

      // 50+ skills
      const fiftySkills = Array.from({ length: 60 }, (_, i) => `Skill_Tag_${i + 1}`);

      // 20+ experience entries with 100+ total bullets
      const twentyExperiences = Array.from({ length: 22 }, (_, eIdx) => ({
        id: `exp_extreme_${eIdx}`,
        company: `Company #${eIdx + 1}: ${longCompany.slice(0, 50)}`,
        role: `Role #${eIdx + 1}: ${longTitle.slice(0, 50)}`,
        startDate: '2020',
        endDate: '2021',
        bullets: Array.from({ length: 5 }, (_, bIdx) => ({
          id: `exp_extreme_${eIdx}_b_${bIdx}`,
          text: `Accomplishment item #${bIdx + 1} for role #${eIdx + 1}: ${longBullet.slice(0, 100)}`
        }))
      }));

      const extremeResume = createEmptyCanonicalResume({
        basics: {
          name: longName,
          email: 'extreme.test@example.com',
          website: longUrl
        },
        skills: [
          {
            id: 'sk_massive',
            category: 'Technical Competencies',
            skills: fiftySkills
          }
        ],
        experience: twentyExperiences
      });

      // 1. Render Model
      const model = createResumeRenderModel(extremeResume);
      expect(model.sections.length).toBeGreaterThan(1);
      const expSec = model.sections.find(s => s.type === 'experience');
      expect(expSec.entries.length).toBe(22);

      // 2. Plain Text
      const text = renderResumePlainText(extremeResume);
      expect(text.length).toBeGreaterThan(5000);

      // 3. HTML
      const html = renderResumeHtml(extremeResume, { asDocument: true });
      expect(html.length).toBeGreaterThan(5000);

      // 4. Jake LaTeX
      const latex = generateJakeLatex(extremeResume);
      expect(latex.length).toBeGreaterThan(5000);
      expect(latex.startsWith('%-------------------------')).toBe(true);
      expect(latex.endsWith('\\end{document}\n')).toBe(true);
    });
  });

  // ===========================================================================
  // 8 & 9. EMPTY FIELD & NULL / UNDEFINED ROBUSTNESS
  // ===========================================================================
  describe('8 & 9. Empty Field & Null/Undefined Robustness', () => {
    it('handles totally empty canonical data across all subsystems safely', async () => {
      const emptyResume = createEmptyCanonicalResume({
        basics: {
          name: '',
          email: '',
          phone: '',
          location: ''
        },
        summary: { text: '' },
        experience: [],
        education: [],
        skills: [],
        projects: [],
        certifications: [],
        achievements: [],
        customSections: []
      });

      // Render model does not crash
      const model = createResumeRenderModel(emptyResume);
      expect(model).toBeDefined();
      expect(model.sections).toEqual([]);

      // Plain text does not crash
      const plain = renderResumePlainText(emptyResume);
      expect(plain).toBe('');

      // HTML does not crash
      const html = renderResumeHtml(emptyResume);
      expect(html).toBe('');

      // LaTeX does not crash
      const latex = generateJakeLatex(emptyResume);
      expect(latex).toContain('\\begin{document}');
      expect(latex).toContain('\\end{document}');

      // ATS analysis runs safely and reports missing data
      const ats = await runAtsAnalysis(emptyResume);
      expect(ats).toBeDefined();
      expect(ats.findings.some(f => f.ruleId === 'missing_name')).toBe(true);
      expect(ats.findings.some(f => f.ruleId === 'missing_email')).toBe(true);

      // Job Match runs safely
      const match = matchJobDescription(emptyResume, 'React TypeScript');
      expect(match).toBeDefined();
      expect(match.overallScore).toBe(0);
    });

    it('handles null/undefined/primitive elements inside array collections without throwing', async () => {
      const malformedResume = {
        id: 'doc_malformed',
        version: '1.0.0',
        basics: { name: 'Malformed Test' },
        // Arrays containing invalid items (null, undefined, strings)
        experience: [null, undefined, 'not-an-object', { role: 'Valid Role', bullets: [null, undefined, 'Bullet String'] }],
        education: [null, { institution: 'Valid Uni' }],
        skills: [null, { category: 'Tech', skills: [null, 'ValidSkill'] }],
        projects: [null, { name: 'Valid Project', bullets: [null] }],
        certifications: [null, { name: 'AWS Certified' }],
        achievements: [null, 'Top Performer']
      };

      // 1. normalizeCanonicalResume repairs it cleanly
      const normalized = normalizeCanonicalResume(malformedResume);
      expect(normalized.basics.name).toBe('Malformed Test');

      // 2. createResumeRenderModel does not crash
      const model = createResumeRenderModel(malformedResume);
      expect(model).toBeDefined();

      // 3. ATS Analysis does not crash
      const ats = await runAtsAnalysis(malformedResume);
      expect(ats).toBeDefined();

      // 4. Job Match does not crash
      const match = matchJobDescription(malformedResume, 'React Developer');
      expect(match).toBeDefined();
    });

    it('all renderers handle null/undefined resume objects gracefully', () => {
      expect(renderResumePlainText(null)).toBe('');
      expect(renderResumePlainText(undefined)).toBe('');
      expect(renderResumeHtml(null)).toBe('');
      expect(renderResumeHtml(undefined)).toBe('');
      expect(generateJakeLatex(null)).toContain('\\end{document}');
      expect(createResumeRenderModel(null).sections).toEqual([]);
    });
  });
});
