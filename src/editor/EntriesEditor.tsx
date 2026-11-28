import { createEntry, moveItem, removeAt, replaceAt } from "../model/sections";
import type { Entry, Resume } from "../model/resume";
import { firstIssue, type Issue } from "../model/validate";
import type { ReactNode } from "react";
import { Button, IconButton, LinesField, SectionCard, TextField, TwoColumns, useFocusRequest } from "./ui";

type Kind = "education" | "experience";

interface Props {
  kind: Kind;
  resume: Resume;
  issues: Issue[];
  onChange: (next: Resume, undoLabel?: string) => void;
  headerActions?: ReactNode;
}

const LABELS = {
  education: { title: "Degree", subtitle: "Institution", add: "+ Add education", heading: "Education" },
  experience: { title: "Role", subtitle: "Company", add: "+ Add experience", heading: "Experience" },
} as const;

/** One card per entry with move up/down and delete. */
export function EntriesEditor({ kind, resume, issues, onChange, headerActions }: Props) {
  const labels = LABELS[kind];
  const entries = resume[kind];
  const requestFocus = useFocusRequest();

  const setEntries = (next: Entry[], undoLabel?: string) => onChange({ ...resume, [kind]: next }, undoLabel);

  /**
   * Where focus goes after the list changes.
   *
   * Adding puts the cursor in the new entry's first field. Deleting moves to the
   * delete button of the entry that took its place (or the one above it), so
   * repeated deletes stay in the list, and to the add button once the list is
   * empty.
   */
  const addEntry = () => {
    setEntries([...entries, createEntry(kind)]);
    requestFocus(`${kind}.${entries.length}-title`);
  };

  const deleteEntry = (index: number) => {
    const entry = entries[index];
    setEntries(removeAt(entries, index), `Deleted ${kind} entry “${entry?.title || labels.title.toLowerCase()}”.`);
    const next = Math.min(index, entries.length - 2);
    requestFocus(next >= 0 ? `${kind}.${next}-delete` : `${kind}-add`);
  };

  return (
    <SectionCard
      title={labels.heading}
      description="Most recent first. Blank lines in the bullet list are ignored when rendering."
      actions={
        <>
          {headerActions}
          <Button id={`${kind}-add`} onClick={addEntry}>
            {labels.add}
          </Button>
        </>
      }
    >
      {entries.length === 0 && <p className="text-xs text-slate-600">No {kind} yet.</p>}

      {entries.map((entry, index) => {
        const base = `${kind}.${index}`;
        const set = (patch: Partial<Entry>) => setEntries(replaceAt(entries, index, { ...entry, ...patch }));

        return (
          <article key={entry.id} className="rounded-md border border-slate-200 bg-slate-50/60 p-3">
            <header className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                {labels.heading} {index + 1}
              </h3>
              <div className="flex items-center gap-1">
                <IconButton
                  label={`Move ${kind} ${index + 1} up`}
                  onClick={() => setEntries(moveItem(entries, index, -1))}
                  disabled={index === 0}
                >
                  ↑
                </IconButton>
                <IconButton
                  label={`Move ${kind} ${index + 1} down`}
                  onClick={() => setEntries(moveItem(entries, index, 1))}
                  disabled={index === entries.length - 1}
                >
                  ↓
                </IconButton>
                <IconButton
                  id={`${kind}.${index}-delete`}
                  label={`Delete ${kind} ${index + 1}`}
                  onClick={() => deleteEntry(index)}
                >
                  🗑
                </IconButton>
              </div>
            </header>

            <div className="space-y-3">
              <TwoColumns>
                <TextField
                  id={`${base}-title`}
                  label={labels.title}
                  value={entry.title}
                  onChange={(title) => set({ title })}
                  error={firstIssue(issues, `${base}.title`)}
                />
                <TextField
                  id={`${base}-subtitle`}
                  label={labels.subtitle}
                  value={entry.subtitle}
                  onChange={(subtitle) => set({ subtitle })}
                  error={firstIssue(issues, `${base}.subtitle`)}
                />
                <TextField
                  id={`${base}-location`}
                  label="Location"
                  value={entry.location}
                  onChange={(location) => set({ location })}
                  error={firstIssue(issues, `${base}.location`)}
                  placeholder="Austin, TX"
                />
                <div className="grid grid-cols-2 gap-3">
                  <TextField
                    id={`${base}-start`}
                    label="Start"
                    value={entry.startDate}
                    onChange={(startDate) => set({ startDate })}
                    error={firstIssue(issues, `${base}.startDate`)}
                    placeholder="Jan 2023"
                  />
                  <TextField
                    id={`${base}-end`}
                    label="End"
                    value={entry.endDate}
                    onChange={(endDate) => set({ endDate })}
                    error={firstIssue(issues, `${base}.endDate`)}
                    placeholder="Present"
                  />
                </div>
              </TwoColumns>

              <LinesField
                id={`${base}-bullets`}
                label="Bullets"
                lines={entry.bullets}
                onChange={(bullets) => set({ bullets })}
                error={firstIssue(issues, `${base}.bullets`)}
                placeholder="Cut p95 latency from 420 ms to 90 ms by…"
              />
            </div>
          </article>
        );
      })}
    </SectionCard>
  );
}
