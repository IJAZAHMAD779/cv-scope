/**
 * EducationEditor - Manage education records with stable IDs
 */

export default function EducationEditor({
  education = [],
  onAddEducation,
  onUpdateEducation,
  onRemoveEducation,
  onReorderEducation
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-bold text-[#000000] dark:text-[#ffffff] uppercase tracking-wider">
          Education History ({education.length})
        </h4>
        <button
          type="button"
          onClick={() =>
            onAddEducation({
              institution: '',
              degree: '',
              field: '',
              location: '',
              startDate: '',
              endDate: '',
              gpa: ''
            })
          }
          className="px-3 py-1.5 rounded-lg bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] text-xs font-medium hover:opacity-90 transition-opacity flex items-center gap-1.5 cursor-pointer"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span>Add Education</span>
        </button>
      </div>

      {education.length === 0 ? (
        <div className="p-6 text-center border border-dashed border-[#e6e6e6] dark:border-[#27272a] rounded-xl text-xs text-[#615d59] dark:text-[#a1a1aa]">
          No education records added yet. Click &quot;Add Education&quot; to begin.
        </div>
      ) : (
        <div className="space-y-4">
          {education.map((edu, eduIdx) => (
            <div
              key={edu.id || eduIdx}
              className="p-4 sm:p-5 rounded-xl border border-[#e6e6e6] dark:border-[#27272a] bg-[#fcfbf9] dark:bg-[#121214] space-y-4 shadow-notion-soft"
            >
              <div className="flex items-center justify-between border-b border-[#e6e6e6] dark:border-[#27272a] pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#e4e4e7] dark:bg-[#27272a] text-[#000000] dark:text-[#ffffff] text-[10px] font-bold flex items-center justify-center">
                    {eduIdx + 1}
                  </span>
                  <span className="text-xs font-bold text-[#000000] dark:text-[#ffffff]">
                    {edu.degree || 'Degree'} {edu.institution ? `at ${edu.institution}` : ''}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {eduIdx > 0 && (
                    <button
                      type="button"
                      onClick={() => onReorderEducation(eduIdx, eduIdx - 1)}
                      title="Move Up"
                      className="p-1 text-[#615d59] hover:text-[#000000] dark:hover:text-[#ffffff] cursor-pointer"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                      </svg>
                    </button>
                  )}
                  {eduIdx < education.length - 1 && (
                    <button
                      type="button"
                      onClick={() => onReorderEducation(eduIdx, eduIdx + 1)}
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
                    onClick={() => onRemoveEducation(edu.id)}
                    className="p-1 text-[#dc2626] hover:text-[#b91c1c] dark:hover:text-[#f87171] ml-2 cursor-pointer"
                    title="Delete Record"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider block mb-1">
                    Institution / University *
                  </label>
                  <input
                    type="text"
                    value={edu.institution || ''}
                    onChange={(e) => onUpdateEducation(edu.id, { institution: e.target.value })}
                    placeholder="e.g. UC Berkeley"
                    className="w-full bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-2.5 py-1.5 text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider block mb-1">
                    Degree & Field *
                  </label>
                  <input
                    type="text"
                    value={edu.degree || ''}
                    onChange={(e) => onUpdateEducation(edu.id, { degree: e.target.value })}
                    placeholder="e.g. B.S. in Computer Science"
                    className="w-full bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-2.5 py-1.5 text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider block mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    value={edu.location || ''}
                    onChange={(e) => onUpdateEducation(edu.id, { location: e.target.value })}
                    placeholder="e.g. Berkeley, CA"
                    className="w-full bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-2.5 py-1.5 text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider block mb-1">
                      Graduation Year / Dates
                    </label>
                    <input
                      type="text"
                      value={edu.endDate || edu.startDate || ''}
                      onChange={(e) => onUpdateEducation(edu.id, { endDate: e.target.value })}
                      placeholder="e.g. 2024"
                      className="w-full bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-2.5 py-1.5 text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-[#615d59] dark:text-[#a1a1aa] uppercase tracking-wider block mb-1">
                      GPA (Optional)
                    </label>
                    <input
                      type="text"
                      value={edu.gpa || ''}
                      onChange={(e) => onUpdateEducation(edu.id, { gpa: e.target.value })}
                      placeholder="e.g. 3.85"
                      className="w-full bg-[#ffffff] dark:bg-[#18181b] border border-[#e6e6e6] dark:border-[#27272a] rounded-lg px-2.5 py-1.5 text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
                    />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
