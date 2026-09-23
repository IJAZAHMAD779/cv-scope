/**
 * SummaryEditor - Editable professional summary
 */

export default function SummaryEditor({ summary = {}, onUpdate }) {
  return (
    <div className="space-y-2">
      <label className="text-[11px] font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider block">
        Professional Summary
      </label>
      <textarea
        value={summary.text || ''}
        onChange={(e) => onUpdate(e.target.value)}
        rows={4}
        placeholder="Brief summary of your background, core strengths, and career achievements..."
        className="w-full bg-[#fcfbf9] dark:bg-[#121214] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg p-3 text-xs sm:text-sm text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff] leading-relaxed resize-y"
      />
      <div className="flex justify-between items-center text-[11px] text-[#615d59] dark:text-[#a1a1aa]">
        <span>Keep it concise (2–4 sentences) targeting your ideal job role.</span>
        <span>{(summary.text || '').length} characters</span>
      </div>
    </div>
  );
}
