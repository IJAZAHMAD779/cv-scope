import { useState } from 'react';
import AtsScoreSummary from './AtsScoreSummary.jsx';
import AtsFindingsList from './AtsFindingsList.jsx';
import AtsRecommendations from './AtsRecommendations.jsx';

export default function AtsAnalysisSection({ atsAnalysis, recommendations = [] }) {
  const [isOpen, setIsOpen] = useState(true);

  if (!atsAnalysis) return null;

  const score = atsAnalysis.overallScore ?? 0;

  return (
    <div className="bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-xl shadow-notion-soft overflow-hidden transition-all duration-200">
      {/* Accordion Header */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full p-6 sm:p-8 flex items-center justify-between text-left hover:bg-[#fafaf9]/60 dark:hover:bg-[#27272a]/30 transition-colors cursor-pointer"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h3 className="font-heading-3 text-[#000000] dark:text-[#ffffff] flex items-center gap-2">
              <span>ATS-Oriented Analysis</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#f4f4f5] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] font-semibold border border-[#e6e6e6] dark:border-[#3f3f46]">
                Deterministic Audit
              </span>
            </h3>
          </div>
          <p className="text-xs text-[#615d59] dark:text-[#a1a1aa]">
            Evaluates resume structure, section detectability, contact formatting, skills clarity, and bullet quality for common ATS systems.
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="flex items-baseline gap-1.5 bg-[#f6f5f4] dark:bg-[#27272a] px-3.5 py-1.5 rounded-xl border border-[#e6e6e6] dark:border-[#3f3f46]">
            <span className="text-xs font-semibold text-[#615d59] dark:text-[#a1a1aa]">Score:</span>
            <span className="text-base font-extrabold text-[#000000] dark:text-[#ffffff]">
              {score}
            </span>
            <span className="text-[11px] text-[#71717a]">/100</span>
          </div>

          <svg
            className={`w-5 h-5 text-[#71717a] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {/* Accordion Content Body */}
      {isOpen && (
        <div className="p-6 sm:p-8 pt-0 space-y-8 border-t border-[#e6e6e6] dark:border-[#27272a]">
          {/* 1. Score Breakdown */}
          <AtsScoreSummary atsAnalysis={atsAnalysis} />

          {/* 2. Prioritized Action Recommendations & PDF Extraction */}
          <AtsRecommendations
            recommendations={recommendations}
            summary={atsAnalysis.summary}
            metadata={atsAnalysis.metadata}
          />

          {/* 3. Detailed Findings List */}
          <AtsFindingsList findings={atsAnalysis.findings} />
        </div>
      )}
    </div>
  );
}
