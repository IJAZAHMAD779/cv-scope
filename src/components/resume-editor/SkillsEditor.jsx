/**
 * SkillsEditor - Interactive categorized skill tag manager
 */

import { useState } from 'react';

export default function SkillsEditor({
  skills = [],
  onAddCategory,
  onUpdateCategory,
  onRemoveCategory,
  onAddSkill,
  onRemoveSkill
}) {
  const [newSkillInputs, setNewSkillInputs] = useState({});
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showAddCategory, setShowAddCategory] = useState(false);

  const handleAddSkillSubmit = (catId) => {
    const val = (newSkillInputs[catId] || '').trim();
    if (!val) return;
    onAddSkill(catId, val);
    setNewSkillInputs((prev) => ({ ...prev, [catId]: '' }));
  };

  const handleCreateCategory = () => {
    const val = newCategoryName.trim();
    if (!val) return;
    onAddCategory({ category: val, skills: [] });
    setNewCategoryName('');
    setShowAddCategory(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-bold text-[#000000] dark:text-[#ffffff] uppercase tracking-wider">
          Skills Matrix ({skills.length} categories)
        </h4>
        <button
          type="button"
          onClick={() => setShowAddCategory(!showAddCategory)}
          className="px-3 py-1.5 rounded-lg bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] text-xs font-medium hover:opacity-90 transition-opacity flex items-center gap-1.5 cursor-pointer"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span>Add Category</span>
        </button>
      </div>

      {showAddCategory && (
        <div className="p-4 rounded-xl border border-[#e6e6e6] dark:border-[#27272a] bg-[#fcfbf9] dark:bg-[#121214] flex items-center gap-2">
          <input
            type="text"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="New Category Name (e.g. Cloud & Infrastructure)"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleCreateCategory();
              }
            }}
            className="flex-1 bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-3 py-1.5 text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
          />
          <button
            type="button"
            onClick={handleCreateCategory}
            className="px-3 py-1.5 rounded-lg bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] text-xs font-medium cursor-pointer"
          >
            Create
          </button>
          <button
            type="button"
            onClick={() => setShowAddCategory(false)}
            className="px-3 py-1.5 rounded-lg bg-transparent text-[#615d59] dark:text-[#a1a1aa] text-xs cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {skills.length === 0 ? (
        <div className="p-6 text-center border border-dashed border-[#e6e6e6] dark:border-[#27272a] rounded-xl text-xs text-[#615d59] dark:text-[#a1a1aa]">
          No skill categories defined yet.
        </div>
      ) : (
        <div className="space-y-4">
          {skills.map((cat, catIdx) => (
            <div
              key={cat.id || catIdx}
              className="p-4 sm:p-5 rounded-xl border border-[#e6e6e6] dark:border-[#27272a] bg-[#fcfbf9] dark:bg-[#121214] space-y-3 shadow-notion-soft"
            >
              <div className="flex items-center justify-between gap-3">
                <input
                  type="text"
                  value={cat.category || ''}
                  onChange={(e) => onUpdateCategory(cat.id, { category: e.target.value })}
                  className="font-bold text-xs sm:text-sm text-[#000000] dark:text-[#ffffff] bg-transparent border-b border-transparent hover:border-[#e6e6e6] focus:border-[#000000] dark:focus:border-[#ffffff] focus:outline-none px-1 py-0.5"
                />
                <button
                  type="button"
                  onClick={() => onRemoveCategory(cat.id)}
                  title="Remove Category"
                  className="p-1 text-[#dc2626] hover:text-[#b91c1c] dark:hover:text-[#f87171] cursor-pointer"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>

              {/* Skills Tags */}
              <div className="flex flex-wrap items-center gap-1.5">
                {Array.isArray(cat.skills) && cat.skills.map((s, sIdx) => {
                  const sName = typeof s === 'string' ? s : (s.name || '');
                  const sId = typeof s === 'string' ? s : (s.id || s.name || sIdx);
                  return (
                    <span
                      key={sId}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] text-xs font-medium text-[#000000] dark:text-[#ffffff] shadow-notion-soft"
                    >
                      <span>{sName}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveSkill(cat.id, sId)}
                        className="text-[#a1a1aa] hover:text-[#dc2626] cursor-pointer ml-0.5"
                      >
                        ×
                      </button>
                    </span>
                  );
                })}

                {/* Inline add tag input */}
                <div className="inline-flex items-center gap-1">
                  <input
                    type="text"
                    value={newSkillInputs[cat.id] || ''}
                    onChange={(e) =>
                      setNewSkillInputs((prev) => ({ ...prev, [cat.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSkillSubmit(cat.id);
                      }
                    }}
                    placeholder="+ add skill..."
                    className="w-24 bg-transparent border border-dashed border-[#e6e6e6] dark:border-[#3f3f46] rounded-md px-2 py-0.5 text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:border-solid focus:border-[#000000] dark:focus:border-[#ffffff]"
                  />
                  {(newSkillInputs[cat.id] || '').trim() && (
                    <button
                      type="button"
                      onClick={() => handleAddSkillSubmit(cat.id)}
                      className="px-2 py-0.5 rounded bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] text-[10px] font-medium cursor-pointer"
                    >
                      Add
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
