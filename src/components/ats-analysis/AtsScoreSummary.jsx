
/**
 * Gets a descriptive rating tier for an ATS Readiness score.
 */
function getScoreTier(score) {
  if (score >= 90) return { label: 'Strong Readiness', color: 'text-[#16a34a] dark:text-[#4ade80]', bg: 'bg-[#16a34a]/10' };
  if (score >= 75) return { label: 'Good Readiness', color: 'text-[#0284c7] dark:text-[#38bdf8]', bg: 'bg-[#0284c7]/10' };
  if (score >= 60) return { label: 'Moderate Risk', color: 'text-[#d97706] dark:text-[#fbbf24]', bg: 'bg-[#d97706]/10' };
  return { label: 'High Parsing Risk', color: 'text-[#dc2626] dark:text-[#f87171]', bg: 'bg-[#dc2626]/10' };
}

export default function AtsScoreSummary({ atsAnalysis }) {
  if (!atsAnalysis) return null;

  const score = atsAnalysis.overallScore || 0;
  const tier = getScoreTier(score);
  const categories = atsAnalysis.categories || {};
  const hasJd = atsAnalysis.metadata?.hasJobDescription;

  const categoryList = [
    { key: 'structure', label: 'Section Structure', data: categories.structure },
    { key: 'contact', label: 'Contact Info', data: categories.contact },
    { key: 'experience', label: 'Experience & Bullets', data: categories.experience },
    { key: 'content', label: 'Skills Presentation', data: categories.content },
    { key: 'formatting', label: 'Formatting & Integrity', data: categories.formatting }
  ];

  if (hasJd && categories.keywords) {
    categoryList.push({ key: 'keywords', label: 'Target JD Alignment', data: categories.keywords });
  }

  return (
    <div className="space-y-6">
      {/* Disclaimer Banner */}
      <div className="p-3.5 rounded-lg bg-[#f4f4f5]/60 dark:bg-[#27272a]/40 border border-[#e6e6e6] dark:border-[#3f3f46] text-xs text-[#615d59] dark:text-[#a1a1aa] flex items-start gap-2.5">
        <svg className="w-4 h-4 text-[#71717a] shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span>
          <strong>ATS Optimization Audit:</strong> Evaluates structure, section detectability, and text extractability against common parsing standards. ATS implementations vary by vendor; no universal scoring guarantee is claimed.
        </span>
      </div>

      {/* Main Score & Progress Bars */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Score Dial / Badge */}
        <div className="md:col-span-4 flex flex-col items-center justify-center p-6 rounded-xl bg-[#f6f5f4] dark:bg-[#09090b] border border-[#e6e6e6] dark:border-[#27272a] text-center space-y-2">
          <span className="text-xs font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider">
            ATS Readiness Score
          </span>
          <div className="flex items-baseline justify-center">
            <span className="text-5xl font-extrabold text-[#000000] dark:text-[#ffffff] tracking-tight">
              {score}
            </span>
            <span className="text-sm font-semibold text-[#71717a] ml-1">/100</span>
          </div>
          <span className={`text-xs font-bold px-3 py-1 rounded-full ${tier.bg} ${tier.color}`}>
            {tier.label}
          </span>
          <span className="text-[11px] text-[#a39e98] dark:text-[#71717a] pt-1">
            {hasJd ? 'Calculated with JD alignment weighting' : 'Calculated for general ATS parsing readiness'}
          </span>
        </div>

        {/* Category Breakdown Progress Bars */}
        <div className="md:col-span-8 space-y-3.5">
          {categoryList.map((cat) => {
            const catScore = cat.data?.score ?? 100;
            return (
              <div key={cat.key} className="space-y-1">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-[#31302e] dark:text-[#e4e4e7]">
                    {cat.label}
                  </span>
                  <span className="font-mono font-medium text-[#615d59] dark:text-[#a1a1aa]">
                    {catScore}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#e6e6e6] dark:bg-[#27272a] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      catScore >= 80
                        ? 'bg-[#16a34a] dark:bg-[#22c55e]'
                        : catScore >= 60
                        ? 'bg-[#d97706] dark:bg-[#f59e0b]'
                        : 'bg-[#dc2626] dark:bg-[#ef4444]'
                    }`}
                    style={{ width: `${catScore}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
