/**
 * JobMatchSummary Component
 * 
 * Displays the deterministic match score dial, coverage dimensions breakdown,
 * and clear factual alignment label.
 */
export default function JobMatchSummary({ matchResult }) {
  if (!matchResult) return null;

  const { overallScore = 0, coverage = {} } = matchResult;

  const isStrong = overallScore >= 75;
  const isModerate = overallScore >= 50;

  return (
    <div
      role="region"
      aria-label={`Job match summary: ${overallScore}% match coverage`}
      className="flex flex-col sm:flex-row items-center gap-6 p-6 rounded-xl bg-[#f6f5f4] dark:bg-[#09090b] border border-[#e6e6e6] dark:border-[#27272a] shadow-notion-soft"
    >
      {/* Score Dial */}
      <div className="flex flex-col items-center justify-center shrink-0">
        <div
          className={`w-24 h-24 rounded-full border-4 flex flex-col items-center justify-center bg-[#ffffff] dark:bg-[#18181b] shadow-notion-soft ${
            isStrong
              ? 'border-[#16a34a] text-[#16a34a] dark:text-[#4ade80]'
              : isModerate
              ? 'border-[#f59e0b] text-[#d97706] dark:text-[#fbbf24]'
              : 'border-[#dc2626] text-[#dc2626] dark:text-[#f87171]'
          }`}
        >
          <span className="text-3xl font-extrabold">{overallScore}%</span>
          <span className="text-[9px] font-bold uppercase tracking-wider text-[#615d59] dark:text-[#a1a1aa] text-center leading-tight">
            Match Coverage
          </span>
        </div>
      </div>

      {/* Details & Dimensional Breakdown */}
      <div className="space-y-3 text-center sm:text-left flex-1 w-full">
        <div>
          <h4 className="text-base font-bold text-[#000000] dark:text-[#ffffff] flex items-center justify-center sm:justify-start gap-2">
            <span>{isStrong ? 'Strong Match' : isModerate ? 'Moderate Alignment' : 'Low Match — Significant Gaps'}</span>
            <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-[#e6e6e6] dark:bg-[#27272a] text-[#71717a] dark:text-[#a1a1aa]">
              Deterministic
            </span>
          </h4>
          <p className="text-xs text-[#615d59] dark:text-[#a1a1aa] leading-relaxed pt-0.5">
            Objective alignment based on verified skills, experience duration, and required qualifications.
          </p>
        </div>

        {/* Dimension Coverage Progress Bars */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="bg-[#ffffff] dark:bg-[#18181b] p-2.5 rounded-lg border border-[#e6e6e6] dark:border-[#27272a] space-y-1">
            <div className="flex justify-between text-[11px] font-medium text-[#71717a] dark:text-[#a1a1aa]">
              <span>Skills (40%)</span>
              <span className="font-bold text-[#000000] dark:text-[#ffffff]">{coverage.skills ?? 0}%</span>
            </div>
            <div className="w-full bg-[#f4f4f5] dark:bg-[#27272a] h-1.5 rounded-full overflow-hidden">
              <div className="bg-[#16a34a] h-full rounded-full" style={{ width: `${coverage.skills ?? 0}%` }} />
            </div>
          </div>

          <div className="bg-[#ffffff] dark:bg-[#18181b] p-2.5 rounded-lg border border-[#e6e6e6] dark:border-[#27272a] space-y-1">
            <div className="flex justify-between text-[11px] font-medium text-[#71717a] dark:text-[#a1a1aa]">
              <span>Exp. (25%)</span>
              <span className="font-bold text-[#000000] dark:text-[#ffffff]">{coverage.experience ?? 0}%</span>
            </div>
            <div className="w-full bg-[#f4f4f5] dark:bg-[#27272a] h-1.5 rounded-full overflow-hidden">
              <div className="bg-[#2563eb] h-full rounded-full" style={{ width: `${coverage.experience ?? 0}%` }} />
            </div>
          </div>

          <div className="bg-[#ffffff] dark:bg-[#18181b] p-2.5 rounded-lg border border-[#e6e6e6] dark:border-[#27272a] space-y-1">
            <div className="flex justify-between text-[11px] font-medium text-[#71717a] dark:text-[#a1a1aa]">
              <span>Quals. (20%)</span>
              <span className="font-bold text-[#000000] dark:text-[#ffffff]">{coverage.qualifications ?? 0}%</span>
            </div>
            <div className="w-full bg-[#f4f4f5] dark:bg-[#27272a] h-1.5 rounded-full overflow-hidden">
              <div className="bg-[#9333ea] h-full rounded-full" style={{ width: `${coverage.qualifications ?? 0}%` }} />
            </div>
          </div>

          <div className="bg-[#ffffff] dark:bg-[#18181b] p-2.5 rounded-lg border border-[#e6e6e6] dark:border-[#27272a] space-y-1">
            <div className="flex justify-between text-[11px] font-medium text-[#71717a] dark:text-[#a1a1aa]">
              <span>Terms (15%)</span>
              <span className="font-bold text-[#000000] dark:text-[#ffffff]">{coverage.keywords ?? 0}%</span>
            </div>
            <div className="w-full bg-[#f4f4f5] dark:bg-[#27272a] h-1.5 rounded-full overflow-hidden">
              <div className="bg-[#d97706] h-full rounded-full" style={{ width: `${coverage.keywords ?? 0}%` }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
