/**
 * AchievementsEditor - Manage achievements/awards
 */

export default function AchievementsEditor({
  achievements = [],
  onAddAchievement,
  onUpdateAchievement,
  onRemoveAchievement
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-bold text-[#000000] dark:text-[#ffffff] uppercase tracking-wider">
          Achievements & Honors ({achievements.length})
        </h4>
        <button
          type="button"
          onClick={() => onAddAchievement({ text: '' })}
          className="px-3 py-1.5 rounded-lg bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] text-xs font-medium hover:opacity-90 transition-opacity flex items-center gap-1.5 cursor-pointer"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span>Add Achievement</span>
        </button>
      </div>

      {achievements.length === 0 ? (
        <div className="p-4 text-center border border-dashed border-[#e6e6e6] dark:border-[#27272a] rounded-xl text-xs text-[#615d59] dark:text-[#a1a1aa]">
          No achievements added yet.
        </div>
      ) : (
        <div className="space-y-2">
          {achievements.map((ach) => (
            <div key={ach.id} className="flex items-center gap-2">
              <span className="text-[#a1a1aa] dark:text-[#52525b] select-none">•</span>
              <input
                type="text"
                value={ach.text || ''}
                onChange={(e) => onUpdateAchievement(ach.id, e.target.value)}
                placeholder="e.g. Dean's Honors List (All Quarters)"
                className="flex-1 bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-2.5 py-1.5 text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
              />
              <button
                type="button"
                onClick={() => onRemoveAchievement(ach.id)}
                title="Remove Achievement"
                className="p-1 text-[#dc2626] hover:text-[#b91c1c] dark:hover:text-[#f87171] cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
