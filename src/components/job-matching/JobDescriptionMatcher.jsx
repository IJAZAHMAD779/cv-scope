import JobMatchSummary from './JobMatchSummary';
import SkillsBreakdown from './SkillsBreakdown';
import ExperienceQualificationsGap from './ExperienceQualificationsGap';

/**
 * JobDescriptionMatcher Component
 * 
 * Container for the deterministic job matching results, skills breakdown,
 * and experience/qualification gap analysis.
 */
export default function JobDescriptionMatcher({
  matchResult,
  tailoringTips = []
}) {
  if (!matchResult) return null;

  return (
    <div className="pt-4 border-t border-[#e6e6e6] dark:border-[#27272a] space-y-6" id="jd-match-results">
      {/* 1. Transparent Deterministic Score Summary */}
      <JobMatchSummary matchResult={matchResult} />

      {/* 2. Skills Breakdown (Matched, Missing, Partial Semantic Matches) */}
      <SkillsBreakdown matchResult={matchResult} />

      {/* 3. Experience Duration & Qualifications Gap Analysis */}
      <ExperienceQualificationsGap
        matchResult={matchResult}
        tailoringTips={tailoringTips}
      />
    </div>
  );
}
