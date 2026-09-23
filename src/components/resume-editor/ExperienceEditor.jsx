/**
 * ExperienceEditor - Manage work experience entries and bullets with stable IDs
 */

import { useState } from 'react';

export default function ExperienceEditor({
  experience = [],
  onAddExperience,
  onUpdateExperience,
  onRemoveExperience,
  onReorderExperience,
  onAddBullet,
  onUpdateBullet,
  onRemoveBullet,
  onReorderBullet
}) {
  const [newBulletTexts, setNewBulletTexts] = useState({});

  const handleAddBulletSubmit = (expId) => {
    const text = (newBulletTexts[expId] || '').trim();
    if (!text) return;
    onAddBullet(expId, text);
    setNewBulletTexts((prev) => ({ ...prev, [expId]: '' }));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-bold text-[#000000] dark:text-[#ffffff] uppercase tracking-wider">
          Experience History ({experience.length})
        </h4>
        <button
          type="button"
          onClick={() =>
            onAddExperience({
              company: '',
              role: '',
              location: '',
              startDate: '',
              endDate: '',
              bullets: []
            })
          }
          className="px-3 py-1.5 rounded-lg bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] text-xs font-medium hover:opacity-90 transition-opacity flex items-center gap-1.5 cursor-pointer"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span>Add Position</span>
        </button>
      </div>

      {experience.length === 0 ? (
        <div className="p-6 text-center border border-dashed border-[#e6e6e6] dark:border-[#27272a] rounded-xl text-xs text-[#615d59] dark:text-[#a1a1aa]">
          No work experience added yet. Click &quot;Add Position&quot; to begin.
        </div>
      ) : (
        <div className="space-y-4">
          {experience.map((exp, expIdx) => (
            <div
              key={exp.id || expIdx}
              className="p-4 sm:p-5 rounded-xl border border-[#e6e6e6] dark:border-[#27272a] bg-[#fcfbf9] dark:bg-[#121214] space-y-4 shadow-notion-soft"
            >
              {/* Header row: Index, Move buttons, Delete */}
              <div className="flex items-center justify-between border-b border-[#e6e6e6] dark:border-[#27272a] pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#e4e4e7] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] text-[10px] font-bold flex items-center justify-center">
                    {expIdx + 1}
                  </span>
                  <span className="text-xs font-bold text-[#000000] dark:text-[#ffffff]">
                    {exp.role || 'New Position'} {exp.company ? `at ${exp.company}` : ''}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {expIdx > 0 && (
                    <button
                      type="button"
                      onClick={() => onReorderExperience(expIdx, expIdx - 1)}
                      title="Move Up"
                      className="p-1 text-[#615d59] hover:text-[#000000] dark:hover:text-[#ffffff] cursor-pointer"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                      </svg>
                    </button>
                  )}
                  {expIdx < experience.length - 1 && (
                    <button
                      type="button"
                      onClick={() => onReorderExperience(expIdx, expIdx + 1)}
                      title="Move Down"
                      className="p-1 text-[#615d59] hover:text-[#000000] dark:hover:text-[#ffffff] cursor-pointer"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveExperience(exp.id)}
                    className="p-1 text-[#dc2626] hover:text-[#b91c1c] dark:hover:text-[#f87171] ml-2 cursor-pointer"
                    title="Delete Position"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Form inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider block mb-1">
                    Job Title / Role *
                  </label>
                  <input
                    type="text"
                    value={exp.role || ''}
                    onChange={(e) => onUpdateExperience(exp.id, { role: e.target.value })}
                    placeholder="e.g. Software Engineer"
                    className="w-full bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-2.5 py-1.5 text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider block mb-1">
                    Company Name *
                  </label>
                  <input
                    type="text"
                    value={exp.company || ''}
                    onChange={(e) => onUpdateExperience(exp.id, { company: e.target.value })}
                    placeholder="e.g. Acme Corp"
                    className="w-full bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-2.5 py-1.5 text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider block mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    value={exp.location || ''}
                    onChange={(e) => onUpdateExperience(exp.id, { location: e.target.value })}
                    placeholder="e.g. Austin, TX or Remote"
                    className="w-full bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-2.5 py-1.5 text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider block mb-1">
                      Start Date
                    </label>
                    <input
                      type="text"
                      value={exp.startDate || ''}
                      onChange={(e) => onUpdateExperience(exp.id, { startDate: e.target.value })}
                      placeholder="e.g. 2022"
                      className="w-full bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-2.5 py-1.5 text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider block mb-1">
                      End Date
                    </label>
                    <input
                      type="text"
                      value={exp.isCurrent ? 'Present' : exp.endDate || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        const isCurrent = val.toLowerCase().trim() === 'present';
                        onUpdateExperience(exp.id, { endDate: val, isCurrent });
                      }}
                      placeholder="e.g. Present"
                      className="w-full bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-2.5 py-1.5 text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
                    />
                  </div>
                </div>
              </div>

              {/* Bullet Points Subsection */}
              <div className="pt-2 space-y-2">
                <label className="text-[10px] font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider block">
                  Bullet Points ({exp.bullets?.length || 0})
                </label>

                {Array.isArray(exp.bullets) && exp.bullets.map((b, bIdx) => (
                  <div key={b.id || bIdx} className="flex items-start gap-2">
                    <span className="text-[#a1a1aa] dark:text-[#52525b] mt-2 select-none">•</span>
                    <textarea
                      value={b.text || ''}
                      onChange={(e) => onUpdateBullet(exp.id, b.id, e.target.value)}
                      rows={2}
                      className="flex-1 bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg p-2 text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff] leading-relaxed resize-y"
                    />
                    <div className="flex flex-col gap-0.5 mt-1 shrink-0">
                      {bIdx > 0 && (
                        <button
                          type="button"
                          onClick={() => onReorderBullet(exp.id, bIdx, bIdx - 1)}
                          title="Move Bullet Up"
                          className="p-1 text-[#615d59] hover:text-[#000000] dark:hover:text-[#ffffff] cursor-pointer"
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                          </svg>
                        </button>
                      )}
                      {bIdx < exp.bullets.length - 1 && (
                        <button
                          type="button"
                          onClick={() => onReorderBullet(exp.id, bIdx, bIdx + 1)}
                          title="Move Bullet Down"
                          className="p-1 text-[#615d59] hover:text-[#000000] dark:hover:text-[#ffffff] cursor-pointer"
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveBullet(exp.id, b.id)}
                        title="Delete Bullet"
                        className="p-1 text-[#dc2626] hover:text-[#b91c1c] dark:hover:text-[#f87171] cursor-pointer"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </div>
                ))}

                {/* Add Bullet Input */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newBulletTexts[exp.id] || ''}
                    onChange={(e) =>
                      setNewBulletTexts((prev) => ({ ...prev, [exp.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddBulletSubmit(exp.id);
                      }
                    }}
                    placeholder="Type new bullet achievement and press Add..."
                    className="flex-1 bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-2.5 py-1.5 text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddBulletSubmit(exp.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#f6f5f4] dark:bg-[#27272a] hover:bg-[#e4e4e7] dark:hover:bg-[#3f3f46] text-[#000000] dark:text-[#ffffff] text-xs font-medium border border-[#e6e6e6] dark:border-[#3f3f46] transition-all cursor-pointer"
                  >
                    Add Bullet
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
