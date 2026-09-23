/**
 * ResumeEditor - Structured, Section-by-Section Canonical Resume Editor
 * 
 * Directly mutates the authoritative CanonicalResume document using immutable
 * canonicalResumeEditor operations. Guarantees stable entity IDs and live sync
 * with the document preview and all export pipelines.
 */

import { useState } from 'react';
import BasicsEditor from './BasicsEditor.jsx';
import SummaryEditor from './SummaryEditor.jsx';
import ExperienceEditor from './ExperienceEditor.jsx';
import EducationEditor from './EducationEditor.jsx';
import SkillsEditor from './SkillsEditor.jsx';
import ProjectsEditor from './ProjectsEditor.jsx';
import CertificationsEditor from './CertificationsEditor.jsx';
import AchievementsEditor from './AchievementsEditor.jsx';

import {
  updateBasics,
  updateSummary,
  addExperience,
  updateExperience,
  removeExperience,
  reorderExperience,
  addExperienceBullet,
  updateExperienceBullet,
  removeExperienceBullet,
  reorderExperienceBullets,
  addEducation,
  updateEducation,
  removeEducation,
  reorderEducation,
  addSkillCategory,
  updateSkillCategory,
  removeSkillCategory,
  addSkillToCategory,
  removeSkillFromCategory,
  addProject,
  updateProject,
  removeProject,
  reorderProjects,
  addProjectBullet,
  updateProjectBullet,
  removeProjectBullet,
  addCertification,
  updateCertification,
  removeCertification,
  addAchievement,
  updateAchievement,
  removeAchievement
} from '../../models/canonicalResumeEditor.js';
import { validateCanonicalResume } from '../../models/canonicalResumeValidation.js';

export default function ResumeEditor({ canonicalResume, onUpdateResume }) {
  const [activeSection, setActiveSection] = useState('basics');

  if (!canonicalResume || typeof canonicalResume !== 'object') {
    return (
      <div className="p-8 text-center text-xs text-[#615d59] dark:text-[#a1a1aa]">
        No structured resume data available to edit.
      </div>
    );
  }

  // Run validation
  const validation = validateCanonicalResume(canonicalResume);

  const sections = [
    { id: 'basics', label: 'Basics & Contact', count: null },
    { id: 'summary', label: 'Summary', count: null },
    { id: 'experience', label: 'Experience', count: canonicalResume.experience?.length || 0 },
    { id: 'education', label: 'Education', count: canonicalResume.education?.length || 0 },
    { id: 'skills', label: 'Skills', count: canonicalResume.skills?.length || 0 },
    { id: 'projects', label: 'Projects', count: canonicalResume.projects?.length || 0 },
    { id: 'extras', label: 'Certifications & Honors', count: (canonicalResume.certifications?.length || 0) + (canonicalResume.achievements?.length || 0) }
  ];

  return (
    <div className="space-y-6">
      {/* Validation notice banner if warnings/errors exist */}
      {(!validation.valid || validation.warnings.length > 0) && (
        <div className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
          !validation.valid
            ? 'bg-[#fef2f2] dark:bg-[#7f1d1d]/20 border-[#fecaca] dark:border-[#991b1b]/40 text-[#991b1b] dark:text-[#f87171]'
            : 'bg-[#fffbeb] dark:bg-[#78350f]/20 border-[#fde68a] dark:border-[#f59e0b]/40 text-[#92400e] dark:text-[#fbbf24]'
        }`}>
          <div className="flex items-center gap-2">
            <span className="font-bold">
              {!validation.valid ? 'Structural Issues:' : 'Resume Notice:'}
            </span>
            <span>
              {!validation.valid
                ? validation.errors[0]?.message
                : validation.warnings[0]?.message}
            </span>
          </div>
          <span className="text-[11px] font-semibold opacity-75 shrink-0">
            {validation.errors.length > 0 ? `${validation.errors.length} error(s)` : `${validation.warnings.length} notice(s)`}
          </span>
        </div>
      )}

      {/* Section Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none border-b border-[#e6e6e6] dark:border-[#27272a]">
        {sections.map((sec) => (
          <button
            key={sec.id}
            type="button"
            onClick={() => setActiveSection(sec.id)}
            className={`px-3 py-2 rounded-t-lg text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer border-b-2 ${
              activeSection === sec.id
                ? 'border-[#000000] dark:border-[#ffffff] text-[#000000] dark:text-[#ffffff] bg-[#f6f5f4] dark:bg-[#18181b]'
                : 'border-transparent text-[#615d59] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
            }`}
          >
            <span>{sec.label}</span>
            {typeof sec.count === 'number' && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                activeSection === sec.id
                  ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                  : 'bg-[#e4e4e7] text-[#52525b] dark:bg-[#27272a] dark:text-[#a1a1aa]'
              }`}>
                {sec.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Active Section Body */}
      <div className="pt-2">
        {activeSection === 'basics' && (
          <BasicsEditor
            basics={canonicalResume.basics}
            onUpdate={(changes) =>
              onUpdateResume((prev) => updateBasics(prev, changes))
            }
          />
        )}

        {activeSection === 'summary' && (
          <SummaryEditor
            summary={canonicalResume.summary}
            onUpdate={(text) =>
              onUpdateResume((prev) => updateSummary(prev, text))
            }
          />
        )}

        {activeSection === 'experience' && (
          <ExperienceEditor
            experience={canonicalResume.experience}
            onAddExperience={(props) =>
              onUpdateResume((prev) => addExperience(prev, props))
            }
            onUpdateExperience={(expId, changes) =>
              onUpdateResume((prev) => updateExperience(prev, expId, changes))
            }
            onRemoveExperience={(expId) =>
              onUpdateResume((prev) => removeExperience(prev, expId))
            }
            onReorderExperience={(from, to) =>
              onUpdateResume((prev) => reorderExperience(prev, from, to))
            }
            onAddBullet={(expId, text) =>
              onUpdateResume((prev) => addExperienceBullet(prev, expId, text))
            }
            onUpdateBullet={(expId, bulletId, text) =>
              onUpdateResume((prev) => updateExperienceBullet(prev, expId, bulletId, text))
            }
            onRemoveBullet={(expId, bulletId) =>
              onUpdateResume((prev) => removeExperienceBullet(prev, expId, bulletId))
            }
            onReorderBullet={(expId, from, to) =>
              onUpdateResume((prev) => reorderExperienceBullets(prev, expId, from, to))
            }
          />
        )}

        {activeSection === 'education' && (
          <EducationEditor
            education={canonicalResume.education}
            onAddEducation={(props) =>
              onUpdateResume((prev) => addEducation(prev, props))
            }
            onUpdateEducation={(eduId, changes) =>
              onUpdateResume((prev) => updateEducation(prev, eduId, changes))
            }
            onRemoveEducation={(eduId) =>
              onUpdateResume((prev) => removeEducation(prev, eduId))
            }
            onReorderEducation={(from, to) =>
              onUpdateResume((prev) => reorderEducation(prev, from, to))
            }
          />
        )}

        {activeSection === 'skills' && (
          <SkillsEditor
            skills={canonicalResume.skills}
            onAddCategory={(props) =>
              onUpdateResume((prev) => addSkillCategory(prev, props))
            }
            onUpdateCategory={(catId, changes) =>
              onUpdateResume((prev) => updateSkillCategory(prev, catId, changes))
            }
            onRemoveCategory={(catId) =>
              onUpdateResume((prev) => removeSkillCategory(prev, catId))
            }
            onAddSkill={(catId, name) =>
              onUpdateResume((prev) => addSkillToCategory(prev, catId, name))
            }
            onRemoveSkill={(catId, sId) =>
              onUpdateResume((prev) => removeSkillFromCategory(prev, catId, sId))
            }
          />
        )}

        {activeSection === 'projects' && (
          <ProjectsEditor
            projects={canonicalResume.projects}
            onAddProject={(props) =>
              onUpdateResume((prev) => addProject(prev, props))
            }
            onUpdateProject={(projId, changes) =>
              onUpdateResume((prev) => updateProject(prev, projId, changes))
            }
            onRemoveProject={(projId) =>
              onUpdateResume((prev) => removeProject(prev, projId))
            }
            onReorderProject={(from, to) =>
              onUpdateResume((prev) => reorderProjects(prev, from, to))
            }
            onAddBullet={(projId, text) =>
              onUpdateResume((prev) => addProjectBullet(prev, projId, text))
            }
            onUpdateBullet={(projId, bulletId, text) =>
              onUpdateResume((prev) => updateProjectBullet(prev, projId, bulletId, text))
            }
            onRemoveBullet={(projId, bulletId) =>
              onUpdateResume((prev) => removeProjectBullet(prev, projId, bulletId))
            }
          />
        )}

        {activeSection === 'extras' && (
          <div className="space-y-8">
            <CertificationsEditor
              certifications={canonicalResume.certifications}
              onAddCertification={(props) =>
                onUpdateResume((prev) => addCertification(prev, props))
              }
              onUpdateCertification={(certId, changes) =>
                onUpdateResume((prev) => updateCertification(prev, certId, changes))
              }
              onRemoveCertification={(certId) =>
                onUpdateResume((prev) => removeCertification(prev, certId))
              }
            />

            <div className="border-t border-[#e6e6e6] dark:border-[#27272a] pt-6">
              <AchievementsEditor
                achievements={canonicalResume.achievements}
                onAddAchievement={(props) =>
                  onUpdateResume((prev) => addAchievement(prev, props))
                }
                onUpdateAchievement={(achId, text) =>
                  onUpdateResume((prev) => updateAchievement(prev, achId, text))
                }
                onRemoveAchievement={(achId) =>
                  onUpdateResume((prev) => removeAchievement(prev, achId))
                }
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
