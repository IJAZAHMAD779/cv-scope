import type { ReactNode } from "react";
import type { Resume } from "../model/resume";
import {
  addCustomSection,
  customSectionId,
  deleteCustomSection,
  isCustomSectionKey,
  moveSection,
  normalizeSectionOrder,
  sectionLabel,
} from "../model/sections";
import { firstIssue, type Issue } from "../model/validate";
import { BasicsEditor } from "./BasicsEditor";
import { CustomSectionEditor } from "./CustomSectionsEditor";
import { EntriesEditor } from "./EntriesEditor";
import { ProjectsEditor } from "./ProjectsEditor";
import { SkillsEditor } from "./SkillsEditor";
import { Button, IconButton, SectionCard, TextAreaField } from "./ui";

interface Props {
  resume: Resume;
  issues: Issue[];
  onChange: (next: Resume, undoLabel?: string) => void;
}

/**
 * The whole form. Sections appear in `sectionOrder`, so moving a section up or
 * down here is exactly what the template will do.
 */
export function Editor({ resume, issues, onChange }: Props) {
  const order = normalizeSectionOrder(resume);

  const orderActions = (key: string, index: number): ReactNode => {
    const name = sectionLabel(resume, key);
    return (
      <>
        <IconButton
          label={`Move section ${name} up`}
          onClick={() => onChange(moveSection(resume, key, -1))}
          disabled={index === 0}
        >
          ↑
        </IconButton>
        <IconButton
          label={`Move section ${name} down`}
          onClick={() => onChange(moveSection(resume, key, 1))}
          disabled={index === order.length - 1}
        >
          ↓
        </IconButton>
      </>
    );
  };

  const renderSection = (key: string, index: number) => {
    if (key === "summary") {
      return (
        <SectionCard
          key={key}
          title="Summary"
          description="Two or three lines on what you do. Optional."
          actions={orderActions(key, index)}
        >
          <TextAreaField
            id="summary"
            label="Summary"
            value={resume.summary}
            onChange={(summary) => onChange({ ...resume, summary })}
            error={firstIssue(issues, "summary")}
            rows={3}
            placeholder="Software engineer with 4 years of experience building web platforms…"
          />
        </SectionCard>
      );
    }
    if (key === "education") {
      return (
        <EntriesEditor
          key={key}
          kind="education"
          resume={resume}
          issues={issues}
          onChange={onChange}
          headerActions={orderActions(key, index)}
        />
      );
    }
    if (key === "skills") {
      return (
        <SkillsEditor
          key={key}
          resume={resume}
          issues={issues}
          onChange={onChange}
          headerActions={orderActions(key, index)}
        />
      );
    }
    if (key === "experience") {
      return (
        <EntriesEditor
          key={key}
          kind="experience"
          resume={resume}
          issues={issues}
          onChange={onChange}
          headerActions={orderActions(key, index)}
        />
      );
    }
    if (key === "projects") {
      return (
        <ProjectsEditor
          key={key}
          resume={resume}
          issues={issues}
          onChange={onChange}
          headerActions={orderActions(key, index)}
        />
      );
    }
    if (isCustomSectionKey(key)) {
      const id = customSectionId(key);
      const section = resume.customSections.find((item) => item.id === id);
      if (!section) return null;
      return (
        <CustomSectionEditor
          key={key}
          section={section}
          index={index}
          resume={resume}
          issues={issues}
          onChange={onChange}
          onMove={(offset) => onChange(moveSection(resume, key, offset))}
          onDelete={() =>
            onChange(
              deleteCustomSection(resume, id),
              `Deleted the “${section.title || "untitled"}” section.`,
            )
          }
        />
      );
    }
    return null;
  };

  return (
    <div className="space-y-4">
      <BasicsEditor resume={resume} issues={issues} onChange={onChange} />

      {order.map(renderSection)}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-slate-300 px-4 py-3">
        <p className="text-xs text-slate-500">
          Add your own section — “Activities”, “Publications”, “Awards”, anything.
        </p>
        <Button onClick={() => onChange(addCustomSection(resume), "Added a custom section.")}>
          + Add custom section
        </Button>
      </div>
    </div>
  );
}
