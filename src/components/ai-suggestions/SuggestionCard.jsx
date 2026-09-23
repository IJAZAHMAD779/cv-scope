import { useState } from 'react';
import { SUGGESTION_STATUS } from '../../models/aiSuggestion';

/**
 * SuggestionCard Component
 * 
 * Displays an individual AI suggestion with target context,
 * diff presentation (Original vs Suggested), rationale, and Accept/Reject controls.
 */
export default function SuggestionCard({
  suggestion,
  onAccept,
  onReject
}) {
  const [copied, setCopied] = useState(false);

  if (!suggestion) return null;

  const {
    context,
    category,
    originalText,
    suggestedText,
    reason,
    status
  } = suggestion;

  const isPending = status === SUGGESTION_STATUS.PENDING;
  const isAccepted = status === SUGGESTION_STATUS.ACCEPTED;
  const isRejected = status === SUGGESTION_STATUS.REJECTED;
  const isStale = status === SUGGESTION_STATUS.STALE;

  const handleCopy = () => {
    navigator.clipboard.writeText(suggestedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className={`p-5 rounded-xl bg-[#ffffff] dark:bg-[#09090b] border transition-all space-y-3.5 text-xs shadow-notion-soft ${
        isAccepted
          ? 'border-[#16a34a] dark:border-[#4ade80]/60 ring-1 ring-[#16a34a]/30'
          : isStale
          ? 'border-[#f59e0b] dark:border-[#fbbf24]/50'
          : isRejected
          ? 'border-[#e6e6e6] dark:border-[#27272a] opacity-60'
          : 'border-[#e6e6e6] dark:border-[#27272a]'
      }`}
    >
      {/* Top Header: Target Context & Category */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {context && (
            <span className="font-semibold text-[#000000] dark:text-[#ffffff] bg-[#f4f4f5] dark:bg-[#18181b] px-2.5 py-1 rounded-md text-[11px]">
              {context}
            </span>
          )}
          {category && (
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-[#f3f4f6] dark:bg-[#27272a] text-[#4b5563] dark:text-[#a1a1aa]">
              {category.replace('_', ' ')}
            </span>
          )}
        </div>

        {/* Status Tag */}
        <div>
          {isAccepted && (
            <span className="px-2.5 py-0.5 rounded-full bg-[#f0fdf4] dark:bg-[#14532d]/40 text-[#166534] dark:text-[#4ade80] font-semibold text-[11px] border border-[#bbf7d0] dark:border-[#15803d]/40 flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
              Applied
            </span>
          )}
          {isRejected && (
            <span className="px-2 py-0.5 rounded-full bg-[#f4f4f5] dark:bg-[#27272a] text-[#71717a] font-medium text-[11px]">
              Rejected
            </span>
          )}
          {isStale && (
            <span className="px-2.5 py-0.5 rounded-full bg-[#fffbeb] dark:bg-[#78350f]/30 text-[#92400e] dark:text-[#fbbf24] font-semibold text-[11px] border border-[#fcd34d] dark:border-[#b45309]/40 flex items-center gap-1">
              <svg className="w-3 h-3 text-[#f59e0b]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              Stale
            </span>
          )}
        </div>
      </div>

      {/* Diff Presentation */}
      <div className="space-y-2">
        {/* Original Text */}
        <div className="flex items-start gap-2.5 text-[#991b1b] dark:text-[#f87171] bg-[#fef2f2] dark:bg-[#7f1d1d]/20 p-3 rounded-lg border border-[#fecaca] dark:border-[#991b1b]/40">
          <span className="font-bold shrink-0 uppercase tracking-wider text-[10px] bg-[#dc2626] text-[#ffffff] px-1.5 py-0.5 rounded">
            Current
          </span>
          <span className="line-through leading-relaxed">{originalText}</span>
        </div>

        {/* Suggested Replacement */}
        <div className="flex items-start gap-2.5 text-[#15803d] dark:text-[#4ade80] bg-[#f0fdf4] dark:bg-[#14532d]/20 p-3 rounded-lg border border-[#bbf7d0] dark:border-[#15803d]/40 font-medium">
          <span className="font-bold shrink-0 uppercase tracking-wider text-[10px] bg-[#16a34a] text-[#ffffff] px-1.5 py-0.5 rounded">
            Suggested
          </span>
          <span className="leading-relaxed">{suggestedText}</span>
        </div>
      </div>

      {/* Rationale */}
      {reason && (
        <p className="text-[#615d59] dark:text-[#a1a1aa] italic text-[11px] leading-relaxed">
          <span className="font-semibold not-italic text-[#31302e] dark:text-[#e4e4e7]">Why:</span> {reason}
        </p>
      )}

      {/* Stale Warning Banner */}
      {isStale && (
        <div className="p-2.5 bg-[#fffbeb] dark:bg-[#78350f]/20 border border-[#fcd34d] dark:border-[#f59e0b]/40 rounded-lg text-[#92400e] dark:text-[#fbbf24] text-[11px] flex items-center gap-2">
          <svg className="w-4 h-4 shrink-0 text-[#d97706]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span>Target was manually edited in the resume. This suggestion cannot be applied to avoid overwriting your newer edits.</span>
        </div>
      )}

      {/* Action Footer */}
      <div className="pt-2 flex items-center justify-between border-t border-[#f4f4f5] dark:border-[#27272a]">
        <div className="flex items-center gap-2">
          {isPending && (
            <>
              <button
                type="button"
                onClick={() => onAccept(suggestion)}
                className="px-4 py-1.5 rounded-full bg-[#000000] dark:bg-[#ffffff] hover:bg-[#18181b] dark:hover:bg-[#e4e4e7] text-[#ffffff] dark:text-[#000000] text-xs font-medium shadow-notion-soft transition-all active:scale-[0.98] flex items-center gap-1.5 cursor-pointer"
              >
                <svg className="w-3.5 h-3.5 text-[#4ade80] dark:text-[#16a34a]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
                <span>Accept</span>
              </button>
              <button
                type="button"
                onClick={() => onReject(suggestion)}
                className="px-3.5 py-1.5 rounded-full bg-[#f4f4f5] dark:bg-[#27272a] hover:bg-[#e4e4e7] dark:hover:bg-[#3f3f46] text-[#71717a] dark:text-[#a1a1aa] hover:text-[#dc2626] text-xs font-medium transition-all cursor-pointer"
              >
                Reject
              </button>
            </>
          )}

          {isAccepted && (
            <span className="text-[#166534] dark:text-[#4ade80] font-medium text-[11px] flex items-center gap-1">
              Changes applied to canonical resume.
            </span>
          )}

          {isRejected && (
            <button
              type="button"
              onClick={() => onAccept(suggestion)}
              className="text-[#615d59] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff] underline text-[11px] cursor-pointer"
            >
              Reconsider & Accept
            </button>
          )}
        </div>

        {/* Copy Button */}
        <button
          type="button"
          onClick={handleCopy}
          className="text-[#615d59] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff] flex items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <svg className="w-3.5 h-3.5 text-[#16a34a] dark:text-[#4ade80]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              <span className="text-[#16a34a] dark:text-[#4ade80]">Copied!</span>
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
