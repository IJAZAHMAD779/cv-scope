import { createSkillGroup, moveItem, removeAt, replaceAt } from "../model/sections";
import type { Resume } from "../model/resume";
import { firstIssue, type Issue } from "../model/validate";
import type { ReactNode } from "react";
import { Button, IconButton, SectionCard, TextField } from "./ui";

interface Props {
  resume: Resume;
  issues: Issue[];
  onChange: (next: Resume, undoLabel?: string) => void;
  headerActions?: ReactNode;
}

/** Skill groups, one row per group with comma separated values. */
export function SkillsEditor({ resume, issues, onChange, headerActions }: Props) {
  const groups = resume.skills;

  return (
    <SectionCard
      title="Skills"
      description="One row per group; separate skills with commas."
      actions={
        <>
          {headerActions}
          <Button onClick={() => onChange({ ...resume, skills: [...groups, createSkillGroup()] })}>+ Add group</Button>
        </>
      }
    >
      {groups.length === 0 && <p className="text-xs text-slate-500">No skill groups yet.</p>}

      {groups.map((group, index) => {
        const base = `skills.${index}`;
        const set = (patch: Partial<typeof group>) =>
          onChange({ ...resume, skills: replaceAt(groups, index, { ...group, ...patch }) });

        return (
          <div key={group.id} className="grid items-end gap-2 sm:grid-cols-[10rem_1fr_auto]">
            <TextField
              id={`${base}-label`}
              label="Group"
              value={group.label}
              onChange={(label) => set({ label })}
              error={firstIssue(issues, `${base}.label`)}
              placeholder="Languages"
            />
            <TextField
              id={`${base}-items`}
              label="Skills"
              value={group.items.join(", ")}
              onChange={(value) => set({ items: value.split(",").map((item) => item.trim()) })}
              error={firstIssue(issues, `${base}.items`)}
              placeholder="TypeScript, Go, Python"
            />
            <div className="flex items-center gap-1 pb-1">
              <IconButton
                label={`Move skill group ${index + 1} up`}
                onClick={() => onChange({ ...resume, skills: moveItem(groups, index, -1) })}
                disabled={index === 0}
              >
                ↑
              </IconButton>
              <IconButton
                label={`Move skill group ${index + 1} down`}
                onClick={() => onChange({ ...resume, skills: moveItem(groups, index, 1) })}
                disabled={index === groups.length - 1}
              >
                ↓
              </IconButton>
              <IconButton
                label={`Delete skill group ${index + 1}`}
                onClick={() =>
                  onChange(
                    { ...resume, skills: removeAt(groups, index) },
                    `Deleted skill group “${group.label || "untitled"}”.`,
                  )
                }
              >
                🗑
              </IconButton>
            </div>
          </div>
        );
      })}
    </SectionCard>
  );
}
