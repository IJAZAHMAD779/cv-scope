/**
 * SkillsBreakdown Component
 * 
 * Displays matched skills with source evidence, partial/related matches,
 * and verified missing skills.
 */
export default function SkillsBreakdown({ matchResult }) {
  if (!matchResult) return null;

  const {
    matchedSkills = [],
    missingSkills = [],
    partialMatches = []
  } = matchResult;

  return (
    <div className="space-y-6">
      {/* 2-Column Grid: Matched Skills vs Missing Skills */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Matched Skills Column (Green) */}
        <div className="p-5 rounded-xl bg-[#f0fdf4] dark:bg-[#14532d]/20 border border-[#bbf7d0] dark:border-[#15803d]/40 space-y-3 shadow-notion-soft">
          <h4 className="text-xs font-semibold text-[#166534] dark:text-[#4ade80] uppercase tracking-wider flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <svg className="w-4 h-4 text-[#16a34a] dark:text-[#4ade80]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
              <span>Matched Skills</span>
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#16a34a] text-[#ffffff] font-bold">
              {matchedSkills.length}
            </span>
          </h4>

          {matchedSkills.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {matchedSkills.map((skill, idx) => (
                <div
                  key={idx}
                  title={skill.evidence?.context || 'Found in resume'}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#ffffff] dark:bg-[#18181b] text-[#15803d] dark:text-[#4ade80] border border-[#86efac] dark:border-[#15803d] shadow-2xs group relative cursor-help"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16a34a] dark:bg-[#4ade80]" />
                  <span>{skill.name}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#166534]/70 dark:text-[#4ade80]/70 italic">No exact matched skills identified.</p>
          )}
        </div>

        {/* Missing Skills Column (Red) */}
        <div className="p-5 rounded-xl bg-[#fef2f2] dark:bg-[#7f1d1d]/20 border border-[#fecaca] dark:border-[#991b1b]/40 space-y-3 shadow-notion-soft">
          <h4 className="text-xs font-semibold text-[#991b1b] dark:text-[#f87171] uppercase tracking-wider flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <svg className="w-4 h-4 text-[#dc2626] dark:text-[#f87171]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
              </svg>
              <span>Missing / Gap Skills</span>
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#dc2626] text-[#ffffff] font-bold">
              {missingSkills.length}
            </span>
          </h4>

          {missingSkills.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {missingSkills.map((skill, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#ffffff] dark:bg-[#18181b] text-[#991b1b] dark:text-[#f87171] border border-[#fca5a5] dark:border-[#991b1b] shadow-2xs"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#dc2626] dark:bg-[#f87171]" />
                  <span>{skill.name}</span>
                  {!skill.required && (
                    <span className="text-[9px] uppercase tracking-wide text-[#71717a] font-normal">(Preferred)</span>
                  )}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#991b1b]/70 dark:text-[#f87171]/70 italic">No critical missing skills detected!</p>
          )}
        </div>
      </div>

      {/* Partial / Related Competency Matches (Amber) */}
      {partialMatches.length > 0 && (
        <div className="p-5 rounded-xl bg-[#fffbeb] dark:bg-[#78350f]/20 border border-[#fcd34d] dark:border-[#b45309]/40 space-y-3 shadow-notion-soft">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-[#92400e] dark:text-[#fbbf24] uppercase tracking-wider flex items-center gap-1.5">
              <svg className="w-4 h-4 text-[#d97706]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Partial / Related Competency Matches</span>
            </h4>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#f59e0b] text-[#ffffff] font-bold">
              {partialMatches.length}
            </span>
          </div>

          <p className="text-xs text-[#92400e] dark:text-[#fbbf24] leading-relaxed">
            These requirements are not completely missing. Your resume demonstrates related experience that can be aligned using the exact terminology.
          </p>

          <div className="space-y-2 pt-1">
            {partialMatches.map((item, idx) => (
              <div
                key={idx}
                className="p-3 bg-[#ffffff] dark:bg-[#18181b] rounded-lg border border-[#fef3c7] dark:border-[#78350f]/50 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#b45309] dark:text-[#fde68a]">
                    JD Term: {item.jdRequirement}
                  </span>
                  {item.context && (
                    <span className="text-[10px] text-[#71717a]">{item.context}</span>
                  )}
                </div>
                <p className="text-[#615d59] dark:text-[#a1a1aa] italic text-[11px]">
                  &quot;{item.resumeEvidence}&quot;
                </p>
                <p className="text-[#92400e] dark:text-[#fbbf24] text-[11px] font-medium">
                  {item.reason}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
