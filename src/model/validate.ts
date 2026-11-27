/**
 * Validation reporting.
 *
 * Validation never blocks editing or saving: it only tells the user what is
 * wrong. The editor keeps every keystroke, the draft is stored as typed, and a
 * problem is shown next to the field it belongs to.
 */
import { resumeSchema, type Resume } from "./resume";

export interface Issue {
  /** Dotted path, e.g. `basics.name` or `experience.0.title`. */
  path: string;
  message: string;
}

/** Runs the strict schema and flattens Zod's issues into field paths. */
export function validateResume(value: unknown): Issue[] {
  const result = resumeSchema.safeParse(value);
  if (result.success) return [];
  return result.error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
}

/** Issues for a field, including the entries below it. */
export function issuesFor(issues: Issue[], path: string): Issue[] {
  return issues.filter((issue) => issue.path === path || issue.path.startsWith(`${path}.`));
}

/** First message for a field, for compact display under an input. */
export function firstIssue(issues: Issue[], path: string): string | undefined {
  return issuesFor(issues, path)[0]?.message;
}

export interface Hint {
  path: string;
  message: string;
}

const isBlank = (value: string) => value.trim() === "";

/**
 * Friendly suggestions for a resume that is valid but incomplete. These are
 * hints, never errors: an empty resume is a perfectly valid draft.
 */
export function completenessHints(resume: Resume): Hint[] {
  const hints: Hint[] = [];
  if (isBlank(resume.basics.name)) {
    hints.push({ path: "basics.name", message: "Add your name so the header has a title." });
  }
  if (isBlank(resume.basics.email) && resume.basics.links.length === 0) {
    hints.push({ path: "basics.email", message: "Add an email address or a link so employers can reach you." });
  }
  if (resume.experience.length === 0 && resume.education.length === 0) {
    hints.push({ path: "experience", message: "Add at least one experience or education entry." });
  }
  if (resume.skills.length === 0) {
    hints.push({ path: "skills", message: "Add a few skills — they are what keyword searches look for." });
  }
  return hints;
}
