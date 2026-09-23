import { useState, useMemo } from 'react';
import { ATS_SEVERITIES } from '../../models/atsAnalysis.js';

// Priority ordering: Errors (Critical) -> Warnings -> Opportunities (Info) -> Verified (Success)
const SEVERITY_ORDER = {
  [ATS_SEVERITIES.ERROR]: 0,
  [ATS_SEVERITIES.WARNING]: 1,
  [ATS_SEVERITIES.INFO]: 2,
  [ATS_SEVERITIES.SUCCESS]: 3
};

export default function AtsFindingsList({ findings = [] }) {
  const [filter, setFilter] = useState('all');

  const errorCount = findings.filter((f) => f.severity === ATS_SEVERITIES.ERROR).length;
  const warningCount = findings.filter((f) => f.severity === ATS_SEVERITIES.WARNING).length;
  const infoCount = findings.filter((f) => f.severity === ATS_SEVERITIES.INFO).length;
  const successCount = findings.filter((f) => f.severity === ATS_SEVERITIES.SUCCESS).length;

  // Filter and sort findings by strict priority: Critical -> Warning -> Info -> Success
  const prioritizedFindings = useMemo(() => {
    const list = findings.filter((f) => {
      if (filter === 'all') return true;
      return f.severity === filter;
    });

    return [...list].sort((a, b) => {
      const orderA = SEVERITY_ORDER[a.severity] ?? 99;
      const orderB = SEVERITY_ORDER[b.severity] ?? 99;
      return orderA - orderB;
    });
  }, [findings, filter]);

  const getSeverityBadge = (severity) => {
    switch (severity) {
      case ATS_SEVERITIES.ERROR:
        return {
          label: 'Critical Issue',
          badgeClass: 'bg-[#dc2626]/10 text-[#dc2626] dark:text-[#f87171] border-[#fecaca] dark:border-[#991b1b]/40',
          icon: '✕'
        };
      case ATS_SEVERITIES.WARNING:
        return {
          label: 'Warning',
          badgeClass: 'bg-[#d97706]/10 text-[#d97706] dark:text-[#fbbf24] border-[#fde68a] dark:border-[#78350f]/40',
          icon: '⚠'
        };
      case ATS_SEVERITIES.SUCCESS:
        return {
          label: 'Verified',
          badgeClass: 'bg-[#16a34a]/10 text-[#16a34a] dark:text-[#4ade80] border-[#bbf7d0] dark:border-[#166534]/40',
          icon: '✓'
        };
      case ATS_SEVERITIES.INFO:
      default:
        return {
          label: 'Opportunity',
          badgeClass: 'bg-[#0284c7]/10 text-[#0284c7] dark:text-[#38bdf8] border-[#bae6fd] dark:border-[#075985]/40',
          icon: 'ℹ'
        };
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e6e6e6] dark:border-[#27272a] pb-3">
        <div className="space-y-0.5">
          <h4 className="text-xs font-semibold text-[#000000] dark:text-[#ffffff] uppercase tracking-wider">
            Prioritized Findings ({findings.length})
          </h4>
          <p className="text-[11px] text-[#615d59] dark:text-[#a1a1aa]">
            Ranked by priority: Critical issues are displayed first.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Findings filter">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              filter === 'all'
                ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                : 'bg-[#f4f4f5] dark:bg-[#27272a] text-[#615d59] dark:text-[#a1a1aa] hover:bg-[#e4e4e7] dark:hover:bg-[#3f3f46]'
            }`}
          >
            All ({findings.length})
          </button>
          {errorCount > 0 && (
            <button
              type="button"
              onClick={() => setFilter(ATS_SEVERITIES.ERROR)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                filter === ATS_SEVERITIES.ERROR
                  ? 'bg-[#dc2626] text-[#ffffff]'
                  : 'bg-[#dc2626]/10 text-[#dc2626] dark:text-[#f87171] hover:bg-[#dc2626]/20'
              }`}
            >
              Critical ({errorCount})
            </button>
          )}
          {warningCount > 0 && (
            <button
              type="button"
              onClick={() => setFilter(ATS_SEVERITIES.WARNING)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                filter === ATS_SEVERITIES.WARNING
                  ? 'bg-[#d97706] text-[#ffffff]'
                  : 'bg-[#d97706]/10 text-[#d97706] dark:text-[#fbbf24] hover:bg-[#d97706]/20'
              }`}
            >
              Warnings ({warningCount})
            </button>
          )}
          {infoCount > 0 && (
            <button
              type="button"
              onClick={() => setFilter(ATS_SEVERITIES.INFO)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                filter === ATS_SEVERITIES.INFO
                  ? 'bg-[#0284c7] text-[#ffffff]'
                  : 'bg-[#0284c7]/10 text-[#0284c7] dark:text-[#38bdf8] hover:bg-[#0284c7]/20'
              }`}
            >
              Opportunities ({infoCount})
            </button>
          )}
          {successCount > 0 && (
            <button
              type="button"
              onClick={() => setFilter(ATS_SEVERITIES.SUCCESS)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                filter === ATS_SEVERITIES.SUCCESS
                  ? 'bg-[#16a34a] text-[#ffffff]'
                  : 'bg-[#16a34a]/10 text-[#16a34a] dark:text-[#4ade80] hover:bg-[#16a34a]/20'
              }`}
            >
              Verified ({successCount})
            </button>
          )}
        </div>
      </div>

      {/* Findings List */}
      <div className="space-y-3">
        {prioritizedFindings.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#a39e98] dark:text-[#71717a] bg-[#f6f5f4]/50 dark:bg-[#09090b]/50 rounded-lg border border-dashed border-[#e6e6e6] dark:border-[#27272a]">
            No issues detected in this category.
          </div>
        ) : (
          prioritizedFindings.map((finding) => {
            const badge = getSeverityBadge(finding.severity);
            return (
              <div
                key={finding.id}
                className="p-4 rounded-xl bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] shadow-notion-soft space-y-2 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border flex items-center gap-1 ${badge.badgeClass}`}
                    >
                      <span aria-hidden="true">{badge.icon}</span>
                      <span>{badge.label}</span>
                    </span>
                    <h5 className="text-xs font-bold text-[#000000] dark:text-[#ffffff]">
                      {finding.title}
                    </h5>
                  </div>
                  <span className="text-[10px] uppercase font-mono text-[#a39e98] dark:text-[#71717a]">
                    {finding.category}
                  </span>
                </div>

                <p className="text-xs text-[#31302e] dark:text-[#d4d4d8] leading-relaxed">
                  {finding.message}
                </p>

                {finding.evidence && (
                  <div className="text-[11px] font-mono bg-[#f4f4f5] dark:bg-[#27272a] px-2.5 py-1 rounded text-[#615d59] dark:text-[#a1a1aa] break-all">
                    <span className="text-[#a39e98] dark:text-[#71717a]">Evidence: </span>
                    {finding.evidence}
                  </div>
                )}

                {finding.suggestion && (
                  <div className="text-[11px] text-[#0284c7] dark:text-[#38bdf8] flex items-start gap-1.5 pt-0.5">
                    <span className="font-semibold shrink-0">Recommendation:</span>
                    <span>{finding.suggestion}</span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
