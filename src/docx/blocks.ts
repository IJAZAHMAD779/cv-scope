/**
 * Turns a resume into a small, serialisable document description.
 *
 * This is the DOCX twin of `src/templates/faangpath.typ`: the same fields, the
 * same order, the same link rules — expressed as blocks instead of Typst code.
 * Keeping it separate from the `docx` library means the content rules can be
 * unit tested without building a single file, and the library itself is only
 * ever loaded when the user asks for a .docx.
 *
 * Differences from the PDF, both deliberate and in the direction the user
 * asked for: entries with no content at all are skipped instead of printed as
 * empty rows, and fields that are blank never produce an empty line.
 */
import { isSafeUrl, normalizeUrl, type Entry, type Resume } from "../model/resume";
import {
  SECTION_LABELS,
  customSectionId,
  isCustomSectionKey,
  normalizeSectionOrder,
} from "../model/sections";

/** A span of text, optionally bold, italic, or a link. */
export interface RunSpec {
  text: string;
  bold?: boolean;
  italic?: boolean;
  /** Only ever set for URLs that passed the same rules as the PDF. */
  url?: string;
}

export type DocBlock =
  | { kind: "name"; text: string }
  | { kind: "contact"; runs: RunSpec[] }
  | { kind: "headline"; text: string }
  | { kind: "heading"; text: string }
  /** A line with left content and optional right-aligned content (dates). */
  | { kind: "row"; left: RunSpec[]; right?: RunSpec[] }
  | { kind: "paragraph"; runs: RunSpec[] }
  | { kind: "bullets"; items: RunSpec[][] };

/**
 * Characters XML 1.0 forbids outright. A resume pasted from another program can
 * easily contain one (form feeds, vertical tabs, stray NULs), and a single one
 * makes the whole .docx unreadable — Word reports a corrupt file, not a typo.
 */
const INVALID_XML_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
/** UTF-16 halves without their partner cannot be encoded as UTF-8 either. */
const LONE_SURROGATES = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
/** Characters that mean "new line" in some input, but not inside an XML run. */
const LINE_BREAKS = /[\t\n\v\f\r\u0085\u2028\u2029]+/g;

/**
 * Makes a string safe to put in a Word run: one line, no XML-invalid
 * characters, and no unpaired surrogates. Everything else — accents, Chinese,
 * Arabic, emoji, non-breaking spaces — is kept exactly as typed.
 */
export function sanitizeDocxText(value: string): string {
  return value
    .replace(LONE_SURROGATES, " ")
    .replace(INVALID_XML_CHARS, " ")
    .replace(LINE_BREAKS, " ")
    .replace(/ {2,}/g, " ")
    .trim();
}

const clean = sanitizeDocxText;

/** A plain run, or nothing when the text is blank. */
function run(text: string, style: { bold?: boolean; italic?: boolean } = {}): RunSpec[] {
  const value = clean(text);
  if (value === "") return [];
  return [{ text: value, ...style }];
}

/** A run that is a link only when the URL is safe; plain text otherwise. */
function linkRun(label: string, url: string, style: { bold?: boolean; italic?: boolean } = {}): RunSpec[] {
  const value = clean(label);
  if (value === "") return [];
  const target = clean(url);
  if (target !== "" && isSafeUrl(target)) {
    return [{ text: value, url: normalizeUrl(target), ...style }];
  }
  return [{ text: value, ...style }];
}

/** Joins run lists with a literal separator, dropping empty neighbours. */
function joinRuns(parts: RunSpec[][], separator: string): RunSpec[] {
  const filled = parts.filter((part) => part.length > 0);
  const joined: RunSpec[] = [];
  filled.forEach((part, index) => {
    if (index > 0) joined.push({ text: separator });
    joined.push(...part);
  });
  return joined;
}

/** "Start – End", or whichever half exists; blank when neither does. */
export function dateRange(entry: Entry): string {
  const start = clean(entry.startDate);
  const end = clean(entry.endDate);
  if (start === "" && end === "") return "";
  if (end === "") return start;
  if (start === "") return end;
  return `${start} – ${end}`;
}

/** True when an entry would print nothing at all. */
function entryHasContent(entry: Entry): boolean {
  return (
    clean(entry.title) !== "" ||
    clean(entry.subtitle) !== "" ||
    clean(entry.location) !== "" ||
    dateRange(entry) !== "" ||
    entry.bullets.some((bullet) => clean(bullet) !== "")
  );
}

/** Labels used in the exported document (the PDF calls the summary "Objective"). */
const DOCX_SECTION_LABELS: Record<string, string> = {
  ...SECTION_LABELS,
  summary: "Objective",
};

function sectionHeading(label: string): DocBlock[] {
  const text = clean(label).toUpperCase();
  return text === "" ? [] : [{ kind: "heading", text }];
}

function bulletBlock(items: string[]): DocBlock[] {
  const runs = items.map((item) => run(item)).filter((item) => item.length > 0);
  return runs.length === 0 ? [] : [{ kind: "bullets", items: runs }];
}

function headerBlocks(resume: Resume): DocBlock[] {
  const basics = resume.basics;
  const blocks: DocBlock[] = [];

  // The PDF sets the name in bold uppercase, so the DOCX matches it.
  const name = clean(basics.name).toUpperCase();
  if (name !== "") blocks.push({ kind: "name", text: name });

  const firstLine = joinRuns([run(basics.phone), run(basics.location)], " | ");
  if (firstLine.length > 0) blocks.push({ kind: "contact", runs: firstLine });

  const secondLine: RunSpec[][] = [];
  const email = clean(basics.email);
  // mailto: is one of the allowed schemes, so the address stays a link.
  if (email !== "") secondLine.push(linkRun(email, `mailto:${email}`));
  for (const link of basics.links) secondLine.push(linkRun(link.label, link.url));
  const contacts = joinRuns(secondLine, " | ");
  if (contacts.length > 0) blocks.push({ kind: "contact", runs: contacts });

  const headline = clean(basics.headline);
  if (headline !== "") blocks.push({ kind: "headline", text: headline });

  return blocks;
}

function summaryBlocks(resume: Resume): DocBlock[] {
  const summary = clean(resume.summary);
  if (summary === "") return [];
  return [...sectionHeading(DOCX_SECTION_LABELS.summary ?? "Summary"), { kind: "paragraph", runs: [{ text: summary }] }];
}

function educationBlocks(resume: Resume): DocBlock[] {
  const entries = resume.education.filter(entryHasContent);
  if (entries.length === 0) return [];

  const blocks = sectionHeading(DOCX_SECTION_LABELS.education ?? "Education");
  for (const entry of entries) {
    const title = clean(entry.title);
    const subtitle = clean(entry.subtitle);
    const left = joinRuns([run(title, { bold: true }), run(subtitle)], ", ");
    const right = run(dateRange(entry));
    if (left.length > 0 || right.length > 0) {
      blocks.push(right.length > 0 ? { kind: "row", left, right } : { kind: "row", left });
    }
    // The PDF prints education notes as ordinary lines, not bullets.
    for (const note of entry.bullets) {
      blocks.push(...[run(note)].filter((runs) => runs.length > 0).map((runs): DocBlock => ({ kind: "paragraph", runs })));
    }
  }
  return blocks;
}

function skillsBlocks(resume: Resume): DocBlock[] {
  const groups = resume.skills
    .map((group) => ({
      label: clean(group.label),
      items: group.items.map((item) => clean(item)).filter((item) => item !== ""),
    }))
    .filter((group) => group.items.length > 0);
  if (groups.length === 0) return [];

  const blocks = sectionHeading(DOCX_SECTION_LABELS.skills ?? "Skills");
  for (const group of groups) {
    const runs = joinRuns(
      [run(group.label, { bold: true }), [{ text: group.items.join(", ") }]],
      ": ",
    );
    blocks.push({ kind: "paragraph", runs });
  }
  return blocks;
}

function experienceBlocks(resume: Resume): DocBlock[] {
  const entries = resume.experience.filter(entryHasContent);
  if (entries.length === 0) return [];

  const blocks = sectionHeading(DOCX_SECTION_LABELS.experience ?? "Experience");
  for (const entry of entries) {
    const left = run(entry.title, { bold: true });
    const right = run(dateRange(entry));
    if (left.length > 0 || right.length > 0) {
      blocks.push(right.length > 0 ? { kind: "row", left, right } : { kind: "row", left });
    }
    const subtitle = run(entry.subtitle);
    const location = run(entry.location, { italic: true });
    if (subtitle.length > 0 || location.length > 0) {
      blocks.push(location.length > 0 ? { kind: "row", left: subtitle, right: location } : { kind: "row", left: subtitle });
    }
    blocks.push(...bulletBlock(entry.bullets));
  }
  return blocks;
}

function projectsBlocks(resume: Resume): DocBlock[] {
  const projects = resume.projects.filter(
    (project) => clean(project.name) !== "" || clean(project.description) !== "" || clean(project.url) !== "",
  );
  if (projects.length === 0) return [];

  const blocks = sectionHeading(DOCX_SECTION_LABELS.projects ?? "Projects");
  for (const project of projects) {
    const name = clean(project.name);
    const description = clean(project.description);
    const runs: RunSpec[] = name === "" ? [] : linkRun(name, project.url, { bold: true });
    if (description !== "") {
      runs.push(...(runs.length > 0 ? [{ text: ". " }, { text: description }] : [{ text: description }]));
    }
    if (runs.length === 0) {
      // Only a URL: show the destination itself rather than an empty line.
      runs.push(...linkRun(clean(project.url), project.url));
    }
    if (runs.length > 0) blocks.push({ kind: "paragraph", runs });
  }
  return blocks;
}

function customBlocks(resume: Resume, id: string): DocBlock[] {
  const section = resume.customSections.find((item) => item.id === id);
  if (!section) return [];
  const items = section.items.map((item) => clean(item)).filter((item) => item !== "");
  // The PDF skips a custom section with no items; so does the DOCX.
  if (items.length === 0) return [];

  const blocks = sectionHeading(section.title);
  blocks.push(...bulletBlock(items));
  return blocks;
}

function sectionBlocks(resume: Resume, key: string): DocBlock[] {
  if (isCustomSectionKey(key)) return customBlocks(resume, customSectionId(key));
  switch (key) {
    case "summary":
      return summaryBlocks(resume);
    case "education":
      return educationBlocks(resume);
    case "skills":
      return skillsBlocks(resume);
    case "experience":
      return experienceBlocks(resume);
    case "projects":
      return projectsBlocks(resume);
    default:
      return [];
  }
}

/**
 * The whole document, in reading order: header, then every section the user
 * kept, in their order. Sections with nothing to show are left out entirely.
 */
export function buildResumeDocument(resume: Resume): DocBlock[] {
  const blocks = headerBlocks(resume);
  for (const key of normalizeSectionOrder(resume)) {
    blocks.push(...sectionBlocks(resume, key));
  }
  return blocks;
}

/** Convenience for tests and callers that only want the plain text. */
export function blockText(block: DocBlock): string {
  switch (block.kind) {
    case "name":
    case "headline":
    case "heading":
      return block.text;
    case "contact":
    case "paragraph":
      return block.runs.map((run) => run.text).join("");
    case "row":
      return [...block.left, ...(block.right ?? [])].map((run) => run.text).join(" ");
    case "bullets":
      return block.items.map((item) => item.map((run) => run.text).join("")).join(" ");
    default:
      return "";
  }
}
