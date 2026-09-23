
export default function AtsRecommendations({ recommendations = [], summary = [], metadata = {} }) {
  const hasPdfVerification = metadata.hasPdfVerification;

  return (
    <div className="space-y-4">
      {/* PDF Extractability Status Card */}
      <div className="p-4 rounded-xl bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] shadow-notion-soft space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full ${hasPdfVerification ? 'bg-[#16a34a]' : 'bg-[#d97706]'}`} />
            <h4 className="text-xs font-bold text-[#000000] dark:text-[#ffffff]">
              ATS PDF Text Extractability
            </h4>
          </div>
          <span className="text-[10px] font-mono uppercase text-[#a39e98] dark:text-[#71717a]">
            {hasPdfVerification ? 'Verified' : 'Ready for Export'}
          </span>
        </div>
        <p className="text-xs text-[#615d59] dark:text-[#a1a1aa] leading-relaxed">
          {hasPdfVerification
            ? 'Candidate fields, headers, and bullet texts were parsed directly from vector PDF text streams with full character extractability.'
            : 'Using CV Scope’s Jake ATS-oriented PDF or Takumi vector export ensures clean single-column selectable text for ATS parsers.'}
        </p>
      </div>

      {/* Actionable Recommendations List */}
      {recommendations.length > 0 && (
        <div className="p-5 rounded-xl bg-[#f6f5f4] dark:bg-[#09090b] border border-[#e6e6e6] dark:border-[#27272a] space-y-3">
          <h4 className="text-xs font-semibold text-[#000000] dark:text-[#ffffff] uppercase tracking-wider flex items-center gap-2">
            <svg className="w-3.5 h-3.5 text-[#0284c7]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            Prioritized ATS Action Items
          </h4>
          <ul className="space-y-2 text-xs text-[#31302e] dark:text-[#d4d4d8]">
            {recommendations.map((rec, i) => (
              <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                <span className="w-4 h-4 rounded-full bg-[#e4e4e7] dark:bg-[#27272a] text-[#71717a] flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Summary Statements */}
      {summary.length > 0 && (
        <div className="space-y-1.5 pt-1">
          {summary.map((stmt, i) => (
            <div key={i} className="text-[11px] text-[#71717a] dark:text-[#a1a1aa] flex items-center gap-2">
              <span className="text-[#16a34a] font-bold">✓</span>
              <span>{stmt}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
