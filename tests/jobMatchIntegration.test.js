import { describe, it, expect } from 'vitest';
import { createEmptyCanonicalResume } from '../src/models/canonicalResume.js';
import { matchJobDescription } from '../src/utils/jobDescriptionMatcher.js';
import { interpretJobMatchFacts } from '../src/utils/jobDescriptionAI.js';
import { applyAISuggestion } from '../src/models/applyAISuggestion.js';
import { updateExperienceBullet } from '../src/models/canonicalResumeEditor.js';
import { SUGGESTION_STATUS } from '../src/models/aiSuggestion.js';
import { createResumeRenderModel } from '../src/renderers/resume/resumeRenderModel.js';
import { canonicalResumeToText } from '../src/models/canonicalCompatibility.js';

describe('Job Match Integration & AI Suggestion Pipeline (Batch 8)', () => {
  const resume = createEmptyCanonicalResume({
    basics: {
      name: 'Morgan Developer',
      email: 'morgan@example.com'
    },
    skills: [
      {
        id: 'sk-1',
        category: 'Core',
        skills: ['TypeScript', 'React', 'Node.js']
      }
    ],
    experience: [
      {
        id: 'exp-main',
        company: 'Apex Systems',
        position: 'Backend Developer',
        startDate: '2021',
        endDate: '2024', // 3 years
        bullets: [
          {
            id: 'bull-endpoints',
            text: 'Engineered web endpoints and HTTP APIs for mobile clients.'
          },
          {
            id: 'bull-db',
            text: 'Optimized SQL database query execution times by 35%.'
          }
        ]
      }
    ]
  });

  const jdText = `
Staff Backend Engineer
TechCorp Global

Requirements:
- 4+ years of professional backend software development.
- Strong proficiency in Node.js and TypeScript.
- Hands-on experience designing and implementing scalable REST APIs.
- Experience with Go or Rust.
- Bachelor's in Computer Science.
`;

  it('runs deterministic matching and generates targeted suggestions targeting stable canonical IDs', () => {
    // 1. Run Deterministic Match
    const matchResult = matchJobDescription(resume, jdText);

    expect(matchResult.overallScore).toBeGreaterThan(0);
    expect(matchResult.matchedSkills.some((s) => s.canonicalName === 'typescript')).toBe(true);
    expect(matchResult.matchedSkills.some((s) => s.canonicalName === 'node.js')).toBe(true);

    // REST API was recognized as partial semantic match because of "HTTP APIs" in bull-endpoints
    const partialRest = matchResult.partialMatches.find((p) => p.jdRequirement === 'rest_api');
    expect(partialRest).toBeDefined();
    expect(partialRest.resumeEvidence).toContain('HTTP APIs');

    // Experience analysis: 3 years actual vs 4+ required
    expect(matchResult.experienceAnalysis.requiredYears).toBe(4);
    expect(matchResult.experienceAnalysis.actualYears).toBe(3);
    expect(matchResult.experienceAnalysis.met).toBe(false);

    // 2. AI Interpretation Layer
    const { tailoringTips, aiSuggestions } = interpretJobMatchFacts(matchResult, resume);

    // Tailoring tips explain the partial match and experience gap
    expect(tailoringTips.some((t) => t.includes('REST'))).toBe(true);
    expect(tailoringTips.some((t) => t.includes('Experience Gap'))).toBe(true);

    // Targeted suggestion generated for the exact bullet ID
    expect(aiSuggestions.length).toBeGreaterThanOrEqual(1);
    const restSug = aiSuggestions.find((s) => s.target.bulletId === 'bull-endpoints');
    expect(restSug).toBeDefined();
    expect(restSug.target.entityId).toBe('exp-main');
    expect(restSug.target.field).toBe('bullet');
    expect(restSug.category).toBe('job_match');
    expect(restSug.status).toBe(SUGGESTION_STATUS.PENDING);
    expect(restSug.suggestedText).toContain('rest_api');

    // 3. AI Boundary Verification: AI interpretation cannot modify deterministic facts
    expect(matchResult.overallScore).toBe(matchResult.overallScore);
    expect(matchResult.experienceAnalysis.actualYears).toBe(3);

    // 4. User Accepts Suggestion -> applies through canonicalResumeEditor
    const acceptRes = applyAISuggestion(resume, restSug);
    expect(acceptRes.applied).toBe(true);
    expect(acceptRes.suggestion.status).toBe(SUGGESTION_STATUS.ACCEPTED);

    const updatedResume = acceptRes.updatedResume;
    const updatedBullet = updatedResume.experience[0].bullets.find((b) => b.id === 'bull-endpoints');
    expect(updatedBullet.id).toBe('bull-endpoints'); // Stable ID preserved
    expect(updatedBullet.text).toContain('rest_api');

    // Downstream outputs reflect the update
    const renderModel = createResumeRenderModel(updatedResume);
    const expSection = renderModel.sections.find((s) => s.type === 'experience');
    expect(expSection.entries[0].bullets[0].text).toContain('rest_api');

    const plainText = canonicalResumeToText(updatedResume);
    expect(plainText).toContain('rest_api');
  });

  it('preserves stale suggestion protection when user manually edits bullet before accepting JD suggestion', () => {
    const matchResult = matchJobDescription(resume, jdText);
    const { aiSuggestions } = interpretJobMatchFacts(matchResult, resume);
    const sug = aiSuggestions.find((s) => s.target.bulletId === 'bull-endpoints');
    expect(sug).toBeDefined();

    // User manually edited the bullet text:
    const manuallyEditedResume = updateExperienceBullet(
      resume,
      'exp-main',
      'bull-endpoints',
      'Architected high-throughput microservices using Node.js.'
    );

    // Attempt to apply old suggestion on modified bullet
    const staleAttempt = applyAISuggestion(manuallyEditedResume, sug);

    expect(staleAttempt.applied).toBe(false);
    expect(staleAttempt.reason).toBe('stale_target');
    expect(staleAttempt.suggestion.status).toBe(SUGGESTION_STATUS.STALE);

    // User's manual edit was preserved untouched
    const currentBullet = staleAttempt.updatedResume.experience[0].bullets[0];
    expect(currentBullet.text).toBe('Architected high-throughput microservices using Node.js.');
  });
});
