import { useState } from 'react';
import SuggestionCard from './SuggestionCard';
import { SUGGESTION_STATUS } from '../../models/aiSuggestion';

/**
 * SuggestionPanel Component
 * 
 * Container for reviewing and filtering AI suggestions.
 * Provides tab filtering (All, Pending, Applied), counters, and cards.
 */
export default function SuggestionPanel({
  suggestions = [],
  onAcceptSuggestion,
  onRejectSuggestion
}) {
  const [activeFilter, setActiveFilter] = useState('pending'); // 'pending' | 'all' | 'accepted'

  if (!Array.isArray(suggestions) || suggestions.length === 0) {
    return null;
  }

  const pendingCount = suggestions.filter((s) => s.status === SUGGESTION_STATUS.PENDING).length;
  const acceptedCount = suggestions.filter((s) => s.status === SUGGESTION_STATUS.ACCEPTED).length;
  const staleCount = suggestions.filter((s) => s.status === SUGGESTION_STATUS.STALE).length;

  const filteredSuggestions = suggestions.filter((s) => {
    if (activeFilter === 'pending') {
      return s.status === SUGGESTION_STATUS.PENDING || s.status === SUGGESTION_STATUS.STALE;
    }
    if (activeFilter === 'accepted') {
      return s.status === SUGGESTION_STATUS.ACCEPTED;
    }
    return true; // 'all'
  });

  return (
    <div className="space-y-4 pt-2" id="ai-suggestion-panel">
      {/* Header and Filter Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e6e6e6] dark:border-[#27272a] pb-3">
        <div className="flex items-center gap-2.5">
          <h4 className="text-xs font-semibold text-[#000000] dark:text-[#ffffff] uppercase tracking-wider">
            Targeted AI Suggestions
          </h4>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#f4f4f5] dark:bg-[#27272a] text-[#71717a] dark:text-[#a1a1aa] font-medium">
            {suggestions.length} total
          </span>
        </div>

        {/* Filter Controls */}
        <div className="flex items-center gap-1 bg-[#f4f4f5] dark:bg-[#18181b] p-0.5 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setActiveFilter('pending')}
            className={`px-3 py-1 rounded-md font-medium transition-all cursor-pointer ${
              activeFilter === 'pending'
                ? 'bg-[#ffffff] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] shadow-sm'
                : 'text-[#71717a] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
            }`}
          >
            Pending ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('accepted')}
            className={`px-3 py-1 rounded-md font-medium transition-all cursor-pointer ${
              activeFilter === 'accepted'
                ? 'bg-[#ffffff] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] shadow-sm'
                : 'text-[#71717a] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
            }`}
          >
            Applied ({acceptedCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className={`px-3 py-1 rounded-md font-medium transition-all cursor-pointer ${
              activeFilter === 'all'
                ? 'bg-[#ffffff] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] shadow-sm'
                : 'text-[#71717a] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
            }`}
          >
            All ({suggestions.length})
          </button>
        </div>
      </div>

      {/* Staleness notification if any */}
      {staleCount > 0 && activeFilter !== 'accepted' && (
        <div className="p-3 bg-[#fffbeb] dark:bg-[#78350f]/20 border border-[#fcd34d] dark:border-[#f59e0b]/40 rounded-lg text-[#92400e] dark:text-[#fbbf24] text-xs flex items-center gap-2">
          <svg className="w-4 h-4 shrink-0 text-[#d97706]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>
            {staleCount} suggestion{staleCount > 1 ? 's are' : ' is'} marked <strong>Stale</strong> because the target text was modified manually. Newer manual edits will not be overwritten.
          </span>
        </div>
      )}

      {/* Cards List */}
      {filteredSuggestions.length === 0 ? (
        <div className="p-8 text-center text-[#71717a] dark:text-[#a1a1aa] text-xs bg-[#fafafa] dark:bg-[#18181b]/50 rounded-xl border border-dashed border-[#e6e6e6] dark:border-[#27272a]">
          {activeFilter === 'pending'
            ? 'All pending suggestions have been reviewed!'
            : activeFilter === 'accepted'
            ? 'No suggestions have been applied yet.'
            : 'No suggestions found.'}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSuggestions.map((suggestion) => (
            <SuggestionCard
              key={suggestion.id}
              suggestion={suggestion}
              onAccept={onAcceptSuggestion}
              onReject={onRejectSuggestion}
            />
          ))}
        </div>
      )}
    </div>
  );
}
