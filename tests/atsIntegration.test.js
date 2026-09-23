import { describe, it, expect } from 'vitest';
import { createEmptyCanonicalResume } from '../src/models/canonicalResume.js';
import { runAtsAnalysis } from '../src/utils/atsAnalyzer.js';
import { interpretAtsFindings } from '../src/utils/atsAI.js';
import { applyAISuggestion } from '../src/models/applyAISuggestion.js';
import { SUGGESTION_STATUS } from '../src/models/aiSuggestion.js';

describe('ATS Analysis & AI Suggestion Pipeline Integration (Batch 9)', () => {
  const resumeWithWeakVerb = createEmptyCanonicalResume({
    basics: {
      name: 'Jordan Rivera',
      email: 'jordan@example.com',
      phone: '+1 (555) 345-6789'
    },
    skills: [
      {
        id: 'sk-1',
        category: 'Development',
        skills: ['React', 'Node.js', 'PostgreSQL']
      }
    ],
    experience: [
      {
        id: 'exp-primary',
        position: 'Full Stack Engineer',
        company: 'Nova Labs',
        startDate: '2022',
        endDate: '2024',
        bullets: [
          {
            id: 'bull-weak',
            text: 'Worked on web application APIs and microservices.'
          }
        ]
      }
    ],
    education: [
      {
        id: 'edu-1',
        institution: 'Boston University',
        degree: 'B.S.'
      }
    ]
  });

  it('runs deterministic ATS analysis, generates targeted suggestions, and applies mutations cleanly', async () => {
    // 1. Initial ATS Analysis
    const initialAnalysis = await runAtsAnalysis(resumeWithWeakVerb);

    const weakFinding = initialAnalysis.findings.find((f) => f.ruleId === 'weak_action_verb');
    expect(weakFinding).toBeDefined();
    expect(weakFinding.entityId).toBe('exp-primary');
    expect(weakFinding.bulletId).toBe('bull-weak');

    // 2. AI Interpretation Layer
    const { recommendations, aiSuggestions } = interpretAtsFindings(initialAnalysis, resumeWithWeakVerb);

    expect(recommendations.length).toBeGreaterThan(0);
    expect(aiSuggestions.length).toBeGreaterThanOrEqual(1);

    const targetedSug = aiSuggestions.find((s) => s.target.bulletId === 'bull-weak');
    expect(targetedSug).toBeDefined();
    expect(targetedSug.target.entityId).toBe('exp-primary');
    expect(targetedSug.status).toBe(SUGGESTION_STATUS.PENDING);
    // Verifies strong action verb replacement was suggested
    expect(targetedSug.suggestedText).not.toMatch(/^worked on/i);

    // 3. User Accepts Suggestion -> Pure mutation through canonicalResumeEditor
    const applyRes = applyAISuggestion(resumeWithWeakVerb, targetedSug);
    expect(applyRes.applied).toBe(true);
    expect(applyRes.suggestion.status).toBe(SUGGESTION_STATUS.ACCEPTED);

    const updatedResume = applyRes.updatedResume;
    const updatedBullet = updatedResume.experience[0].bullets.find((b) => b.id === 'bull-weak');
    expect(updatedBullet.id).toBe('bull-weak'); // Stable ID preserved
    expect(updatedBullet.text).not.toMatch(/^worked on/i);

    // 4. Re-run ATS Analysis on Updated Resume
    const updatedAnalysis = await runAtsAnalysis(updatedResume);

    // Weak verb finding for this bullet is now resolved!
    const remainingWeakFinding = updatedAnalysis.findings.find((f) => f.bulletId === 'bull-weak' && f.ruleId === 'weak_action_verb');
    expect(remainingWeakFinding).toBeUndefined();

    // Overall ATS Readiness score improved or stayed high
    expect(updatedAnalysis.overallScore).toBeGreaterThanOrEqual(initialAnalysis.overallScore);
  });

  it('enforces strict AI boundary: AI does not modify scores directly or hallucinate statistics', async () => {
    const analysis = await runAtsAnalysis(resumeWithWeakVerb);
    const originalScore = analysis.overallScore;

    const { recommendations, aiSuggestions } = interpretAtsFindings(analysis, resumeWithWeakVerb);

    // Deterministic score is unchanged
    expect(analysis.overallScore).toBe(originalScore);

    // AI suggestions do NOT contain hallucinated fake metrics
    aiSuggestions.forEach((sug) => {
      // Must not invent phrases like "increased revenue by 99%"
      expect(sug.suggestedText).not.toContain('revenue by');
      expect(sug.suggestedText).not.toContain('saved $');
    });

    // Recommendations prompt the user instead
    const metricRec = recommendations.find((r) => r.includes('Quantify Impact'));
    if (metricRec) {
      expect(metricRec).toContain('If you have metrics');
    }
  });
});
