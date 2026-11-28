/**
 * The shared resume data model.
 *
 * This module is the single source of truth for resume content. It knows
 * nothing about templates, Typst, PDFs or the UI, so a new template can be
 * added without touching it.
 *
 * All user input is validated here with Zod. Anything that reaches a template
 * has already passed these checks.
 */
import { z } from "zod";

/**
 * Templates the app can render.
 *
 * The first entry is the default, which is also what a draft or backup written
 * before templates existed decodes to — older data therefore opens in
 * FAANGPath, exactly as it was saved.
 */
export const TEMPLATE_IDS = ["faangpath", "engineeringresumes", "classic"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];
export const DEFAULT_TEMPLATE_ID: TemplateId = "faangpath";

/** Link schemes we are willing to emit into a PDF or DOCX. */
export const ALLOWED_LINK_PROTOCOLS = ["http:", "https:", "mailto:"] as const;

/**
 * Normalises a user-typed URL: "example.com" becomes "https://example.com",
 * while "mailto:..." and explicit schemes are kept.
 */
export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed === "") return "";
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

/** True only for http, https and mailto URLs that parse cleanly. */
export function isSafeUrl(raw: string): boolean {
  const normalized = normalizeUrl(raw);
  if (normalized === "") return false;
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return false;
  }
  return (ALLOWED_LINK_PROTOCOLS as readonly string[]).includes(parsed.protocol);
}

const safeUrlSchema = z
  .string()
  .max(2048)
  .transform(normalizeUrl)
  .refine((value) => value === "" || isSafeUrl(value), {
    message: "Only http, https and mailto links are allowed.",
  });

const text = (max: number) => z.string().max(max);

export const linkSchema = z.object({
  id: z.string().min(1),
  /** Text shown in the resume, e.g. "linkedin.com/in/alex". */
  label: text(120),
  /** Destination; validated and normalised to an allowed scheme. */
  url: safeUrlSchema,
});
export type Link = z.infer<typeof linkSchema>;

export const entrySchema = z.object({
  id: z.string().min(1),
  /** Role, degree or project name. */
  title: text(160),
  /** Company, school or project context. */
  subtitle: text(160),
  location: text(120),
  startDate: text(40),
  endDate: text(40),
  bullets: z.array(text(600)).max(20),
});
export type Entry = z.infer<typeof entrySchema>;

export const skillGroupSchema = z.object({
  id: z.string().min(1),
  label: text(60),
  items: z.array(text(120)).max(40),
});
export type SkillGroup = z.infer<typeof skillGroupSchema>;

export const projectSchema = z.object({
  id: z.string().min(1),
  name: text(160),
  description: text(800),
  url: safeUrlSchema,
});
export type Project = z.infer<typeof projectSchema>;

export const customSectionSchema = z.object({
  id: z.string().min(1),
  title: text(60),
  items: z.array(text(600)).max(30),
});
export type CustomSection = z.infer<typeof customSectionSchema>;

/** Standard section identifiers, used by `sectionOrder`. */
export const STANDARD_SECTIONS = [
  "summary",
  "education",
  "skills",
  "experience",
  "projects",
] as const;
export type StandardSection = (typeof STANDARD_SECTIONS)[number];

export const resumeSchema = z.object({
  version: z.literal(1),
  /**
   * Which PDF template to use. Defaulted rather than required so that drafts
   * and backups saved before templates existed still load.
   */
  template: z.enum(TEMPLATE_IDS).default(DEFAULT_TEMPLATE_ID),
  basics: z.object({
    name: text(120),
    /** Optional line under the name, e.g. "Software Engineer". */
    headline: text(120),
    email: text(160),
    phone: text(60),
    location: text(120),
    links: z.array(linkSchema).max(8),
  }),
  summary: text(2000),
  education: z.array(entrySchema).max(10),
  skills: z.array(skillGroupSchema).max(15),
  experience: z.array(entrySchema).max(20),
  projects: z.array(projectSchema).max(20),
  customSections: z.array(customSectionSchema).max(10),
  /**
   * Display order of sections. A custom section is referenced as
   * "custom:<id>"; anything not listed is not rendered.
   */
  sectionOrder: z.array(z.string()),
});
export type Resume = z.infer<typeof resumeSchema>;

export const DEFAULT_SECTION_ORDER: string[] = [
  "summary",
  "education",
  "skills",
  "experience",
  "projects",
];

/** Parses unknown input, throwing a readable error listing the first problem. */
export function parseResume(input: unknown): Resume {
  const result = resumeSchema.safeParse(input);
  if (!result.success) {
    const first = result.error.issues[0];
    const path = first?.path.join(".") ?? "resume";
    throw new Error(`Invalid resume data at "${path}": ${first?.message ?? "unknown error"}`);
  }
  return result.data;
}

/**
 * Validates and serialises a resume for the Typst boundary.
 *
 * Running the schema again here is deliberate: it is the single gate that keeps
 * unvalidated values (for example a `javascript:` link) away from templates.
 */
export function serializeResume(resume: Resume): string {
  return JSON.stringify(resumeSchema.parse(resume));
}

/** A blank resume, used when the app starts without a saved draft. */
export function createEmptyResume(): Resume {
  return {
    version: 1,
    template: DEFAULT_TEMPLATE_ID,
    basics: {
      name: "",
      headline: "",
      email: "",
      phone: "",
      location: "",
      links: [],
    },
    summary: "",
    education: [],
    skills: [],
    experience: [],
    projects: [],
    customSections: [],
    sectionOrder: [...DEFAULT_SECTION_ORDER],
  };
}

/** Stable-enough ids for entries created in the editor. */
export function createId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Strict serialisation for the Typst boundary, with a readable failure. */
export function trySerializeResume(
  resume: Resume,
): { ok: true; json: string } | { ok: false; message: string } {
  try {
    return { ok: true, json: serializeResume(resume) };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}
