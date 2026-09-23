/**
 * ExperienceQualificationsGap Component
 * 
 * Displays objective analysis of experience duration requirements vs candidate
 * actual experience, education degree match, and actionable tailoring tips.
 */
export default function ExperienceQualificationsGap({ matchResult, tailoringTips = [] }) {
  if (!matchResult) return null;

  const {
    experienceAnalysis = {},
    educationAnalysis = {}
  } = matchResult;

  const hasExpReq = experienceAnalysis.requiredYears > 0;

  return (
    <div className="space-y-6">
      {/* 2-Column Grid: Experience Duration vs Education */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Experience Duration Analysis */}
        <div className="p-5 rounded-xl bg-[#ffffff] dark:bg-[#09090b] border border-[#e6e6e6] dark:border-[#27272a] space-y-3 shadow-notion-soft">
          <h4 className="text-xs font-semibold text-[#000000] dark:text-[#ffffff] uppercase tracking-wider flex items-center justify-between">
            <span>Experience Duration Analysis</span>
            {hasExpReq && (
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  experienceAnalysis.met
                    ? 'bg-[#f0fdf4] text-[#166534] dark:bg-[#14532d]/40 dark:text-[#4ade80]'
                    : 'bg-[#fffbeb] text-[#92400e] dark:bg-[#78350f]/40 dark:text-[#fbbf24]'
                }`}
              >
                {experienceAnalysis.met ? 'Requirement Met' : `${experienceAnalysis.gapYears} yr Gap`}
              </span>
            )}
          </h4>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between items-center py-1 border-b border-[#f4f4f5] dark:border-[#27272a]">
              <span className="text-[#71717a] dark:text-[#a1a1aa]">Required by Position:</span>
              <span className="font-semibold text-[#000000] dark:text-[#ffffff]">
                {hasExpReq ? `${experienceAnalysis.requiredYears}+ years` : 'Not specified'}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-[#f4f4f5] dark:border-[#27272a]">
              <span className="text-[#71717a] dark:text-[#a1a1aa]">Candidate Experience:</span>
              <span className="font-semibold text-[#000000] dark:text-[#ffffff]">
                ~{experienceAnalysis.actualYears} years
              </span>
            </div>
            <p className="text-[11px] text-[#615d59] dark:text-[#a1a1aa] pt-1 leading-relaxed">
              {experienceAnalysis.details}
            </p>
          </div>
        </div>

        {/* Education Requirement Analysis */}
        <div className="p-5 rounded-xl bg-[#ffffff] dark:bg-[#09090b] border border-[#e6e6e6] dark:border-[#27272a] space-y-3 shadow-notion-soft">
          <h4 className="text-xs font-semibold text-[#000000] dark:text-[#ffffff] uppercase tracking-wider flex items-center justify-between">
            <span>Education Alignment</span>
            {educationAnalysis.requiredDegree && (
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  educationAnalysis.met
                    ? 'bg-[#f0fdf4] text-[#166534] dark:bg-[#14532d]/40 dark:text-[#4ade80]'
                    : 'bg-[#fef2f2] text-[#991b1b] dark:bg-[#7f1d1d]/40 dark:text-[#f87171]'
                }`}
              >
                {educationAnalysis.met ? 'Aligned' : 'Degree Gap'}
              </span>
            )}
          </h4>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between items-center py-1 border-b border-[#f4f4f5] dark:border-[#27272a]">
              <span className="text-[#71717a] dark:text-[#a1a1aa]">Target Degree Level:</span>
              <span className="font-semibold text-[#000000] dark:text-[#ffffff]">
                {educationAnalysis.requiredDegree || 'Flexible / Not specified'}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-[#f4f4f5] dark:border-[#27272a]">
              <span className="text-[#71717a] dark:text-[#a1a1aa]">Candidate Degree(s):</span>
              <span className="font-semibold text-[#000000] dark:text-[#ffffff] text-right">
                {educationAnalysis.candidateDegrees?.length > 0
                  ? educationAnalysis.candidateDegrees.join(', ')
                  : 'No degrees listed'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tailoring Recommendations */}
      {tailoringTips.length > 0 && (
        <div className="p-6 rounded-xl bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] space-y-4 shadow-notion-soft">
          <h4 className="text-xs font-semibold text-[#000000] dark:text-[#ffffff] uppercase tracking-wider flex items-center gap-2">
            <span>💡 Strategic Tailoring Recommendations</span>
          </h4>
          <ul className="space-y-3">
            {tailoringTips.map((tip, idx) => (
              <li key={idx} className="text-xs text-[#31302e] dark:text-[#e4e4e7] flex items-start gap-3 leading-relaxed">
                <span className="w-5 h-5 rounded-full bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] font-bold shrink-0 text-[11px] flex items-center justify-center">
                  {idx + 1}
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
