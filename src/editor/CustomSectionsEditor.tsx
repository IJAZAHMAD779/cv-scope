import { customSectionId } from "../model/sections";
import type { CustomSection, Resume } from "../model/resume";
import { firstIssue, type Issue } from "../model/validate";
import { Button, IconButton, LinesField, SectionCard, TextField } from "./ui";

interface Props {
  section: CustomSection;
  index: number;
  resume: Resume;
  issues: Issue[];
  onChange: (next: Resume, undoLabel?: string) => void;
  onMove: (offset: number) => void;
  onDelete: () => void;
}

/** A user-defined section, e.g. "Activities" or "Publications". */
export function CustomSectionEditor({
  section,
  index,
  resume,
  issues,
  onChange,
  onMove,
  onDelete,
}: Props) {
  const key = `customSections.${resume.customSections.findIndex((item) => item.id === section.id)}`;
  const set = (patch: Partial<CustomSection>) =>
    onChange({
      ...resume,
      customSections: resume.customSections.map((item) =>
        item.id === section.id ? { ...item, ...patch, id: section.id } : item,
      ),
    });

  return (
    <SectionCard
      title={`Custom section: ${section.title || "Untitled"}`}
      testId="custom-section"
      description={`Shown as “${section.title || "Untitled"}” in the resume.`}
      actions={
        <>
          <IconButton label={`Move section ${index + 1} up`} onClick={() => onMove(-1)} disabled={index === 0}>
            ↑
          </IconButton>
          <IconButton label={`Move section ${index + 1} down`} onClick={() => onMove(1)}>
            ↓
          </IconButton>
          <Button id={`${key}-delete`} variant="danger" onClick={onDelete}>
            Delete section
          </Button>
        </>
      }
    >
      <TextField
        id={`${key}-title`}
        label="Section title"
        value={section.title}
        onChange={(title) => set({ title })}
        error={firstIssue(issues, `${key}.title`)}
        placeholder="Activities"
      />
      <LinesField
        id={`${key}-items`}
        label="Entries"
        lines={section.items}
        onChange={(items) => set({ items })}
        error={firstIssue(issues, `${key}.items`)}
        placeholder="Volunteer instructor at a local Python bootcamp…"
      />
      <p className="text-xs text-ink-muted">Custom section id: {customSectionId(`custom:${section.id}`)}</p>
    </SectionCard>
  );
}
