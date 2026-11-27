import { createProject, moveItem, removeAt, replaceAt } from "../model/sections";
import type { Resume } from "../model/resume";
import { firstIssue, type Issue } from "../model/validate";
import type { ReactNode } from "react";
import { Button, IconButton, SectionCard, TextAreaField, TextField, useFocusRequest } from "./ui";

interface Props {
  resume: Resume;
  issues: Issue[];
  onChange: (next: Resume, undoLabel?: string) => void;
  headerActions?: ReactNode;
}

/** Projects: a name (optionally linked), a URL and a short description. */
export function ProjectsEditor({ resume, issues, onChange, headerActions }: Props) {
  const projects = resume.projects;
  const requestFocus = useFocusRequest();

  /** Adds a project and puts the cursor in its name field. */
  const addProject = () => {
    onChange({ ...resume, projects: [...projects, createProject()] });
    requestFocus(`projects.${projects.length}-name`);
  };

  /** Deletes a project and keeps focus in the list (or on the add button). */
  const deleteProject = (index: number) => {
    const project = projects[index];
    onChange({ ...resume, projects: removeAt(projects, index) }, `Deleted project “${project?.name || "untitled"}”.`);
    const next = Math.min(index, projects.length - 2);
    requestFocus(next >= 0 ? `projects.${next}-delete` : "projects-add");
  };

  return (
    <SectionCard
      title="Projects"
      description="Optional. The name becomes a link when a URL is set."
      actions={
        <>
          {headerActions}
          <Button id="projects-add" onClick={addProject}>
            + Add project
          </Button>
        </>
      }
    >
      {projects.length === 0 && <p className="text-xs text-slate-600">No projects yet.</p>}

      {projects.map((project, index) => {
        const base = `projects.${index}`;
        const set = (patch: Partial<typeof project>) =>
          onChange({ ...resume, projects: replaceAt(projects, index, { ...project, ...patch }) });

        return (
          <article key={project.id} className="rounded-md border border-slate-200 bg-slate-50/60 p-3">
            <header className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">Project {index + 1}</h3>
              <div className="flex items-center gap-1">
                <IconButton
                  label={`Move project ${index + 1} up`}
                  onClick={() => onChange({ ...resume, projects: moveItem(projects, index, -1) })}
                  disabled={index === 0}
                >
                  ↑
                </IconButton>
                <IconButton
                  label={`Move project ${index + 1} down`}
                  onClick={() => onChange({ ...resume, projects: moveItem(projects, index, 1) })}
                  disabled={index === projects.length - 1}
                >
                  ↓
                </IconButton>
                <IconButton
                  id={`projects.${index}-delete`}
                  label={`Delete project ${index + 1}`}
                  onClick={() => deleteProject(index)}
                >
                  🗑
                </IconButton>
              </div>
            </header>

            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  id={`${base}-name`}
                  label="Name"
                  value={project.name}
                  onChange={(name) => set({ name })}
                  error={firstIssue(issues, `${base}.name`)}
                />
                <TextField
                  id={`${base}-url`}
                  label="URL"
                  type="url"
                  value={project.url}
                  onChange={(url) => set({ url })}
                  error={firstIssue(issues, `${base}.url`)}
                  placeholder="https://github.com/you/project"
                />
              </div>
              <TextAreaField
                id={`${base}-description`}
                label="Description"
                value={project.description}
                onChange={(description) => set({ description })}
                error={firstIssue(issues, `${base}.description`)}
                rows={2}
              />
            </div>
          </article>
        );
      })}
    </SectionCard>
  );
}
