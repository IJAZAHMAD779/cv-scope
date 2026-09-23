import { describe, it, expect } from 'vitest';
import { calculateJobMatchScore, DEFAULT_WEIGHTS } from '../src/utils/jobMatchScoring.js';

describe('Job Match Scoring Engine (Batch 8)', () => {
  it('computes 100% score when all skills, experience, qualifications, and keywords align', () => {
    const score = calculateJobMatchScore({
      matchedSkillsCount: 5,
      totalSkillsCount: 5,
      partialSkillsCount: 0,
      candidateYears: 5,
      requiredYears: 5,
      matchedQualificationsCount: 4,
      totalQualificationsCount: 4,
      matchedKeywordsCount: 10,
      totalKeywordsCount: 10
    });

    expect(score.overallScore).toBe(100);
    expect(score.coverage.skills).toBe(100);
    expect(score.coverage.experience).toBe(100);
    expect(score.coverage.qualifications).toBe(100);
    expect(score.coverage.keywords).toBe(100);
  });

  it('computes 0% score when nothing matches', () => {
    const score = calculateJobMatchScore({
      matchedSkillsCount: 0,
      totalSkillsCount: 5,
      partialSkillsCount: 0,
      candidateYears: 0,
      requiredYears: 5,
      matchedQualificationsCount: 0,
      totalQualificationsCount: 4,
      matchedKeywordsCount: 0,
      totalKeywordsCount: 10
    });

    expect(score.overallScore).toBe(0);
  });

  it('is completely deterministic and repeatable across multiple runs', () => {
    const params = {
      matchedSkillsCount: 3,
      totalSkillsCount: 5,
      partialSkillsCount: 1,
      candidateYears: 3,
      requiredYears: 5,
      matchedQualificationsCount: 2,
      totalQualificationsCount: 3,
      matchedKeywordsCount: 6,
      totalKeywordsCount: 10
    };

    const run1 = calculateJobMatchScore(params);
    const run2 = calculateJobMatchScore(params);
    const run3 = calculateJobMatchScore(params);

    expect(run1.overallScore).toBe(run2.overallScore);
    expect(run2.overallScore).toBe(run3.overallScore);
    expect(run1.coverage).toEqual(run2.coverage);
  });

  it('awards partial credit (0.5x) for partial / semantic skill matches', () => {
    const noPartial = calculateJobMatchScore({
      matchedSkillsCount: 2,
      totalSkillsCount: 4,
      partialSkillsCount: 0
    });

    const withPartial = calculateJobMatchScore({
      matchedSkillsCount: 2,
      totalSkillsCount: 4,
      partialSkillsCount: 2 // 2 full + (2 * 0.5) = 3 effective / 4 = 75%
    });

    expect(noPartial.coverage.skills).toBe(50);
    expect(withPartial.coverage.skills).toBe(75);
    expect(withPartial.overallScore).toBeGreaterThan(noPartial.overallScore);
  });

  it('dynamically rebalances weights when JD does not specify experience duration or qualifications', () => {
    // Only skills and keywords specified in JD
    const score = calculateJobMatchScore({
      matchedSkillsCount: 4,
      totalSkillsCount: 4, // 100% skills
      requiredYears: 0,    // no exp req
      totalQualificationsCount: 0, // no quals
      matchedKeywordsCount: 5,
      totalKeywordsCount: 10 // 50% keywords
    });

    // Active weights: skills (0.40) + keywords (0.15) = 0.55 total
    // Normalized skills weight: 0.40 / 0.55 = ~0.727
    // Normalized keywords weight: 0.15 / 0.55 = ~0.273
    // Expected: 100 * 0.727 + 50 * 0.273 = ~86%
    expect(score.overallScore).toBe(86);
    expect(score.breakdown.weights.skills).toBeCloseTo(DEFAULT_WEIGHTS.skills / (DEFAULT_WEIGHTS.skills + DEFAULT_WEIGHTS.keywords), 2);
  });
});
