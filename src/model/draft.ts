/**
 * Reading and writing resume drafts.
 *
 * Drafts are stored exactly as the user typed them. Decoding is deliberately
 * forgiving: a draft that fails strict validation (an unfinished link, a field
 * that is too long, an older format) still loads, with the broken parts kept as
 * they are so nothing disappears. Strict validation only happens when the data
 * is about to be rendered or exported.
 */
import {
  createId,
  DEFAULT_TEMPLATE_ID,
  TEMPLATE_IDS,
  normalizeUrl,
  resumeSchema,
  type CustomSection,
  type Entry,
  type Link,
  type Project,
  type Resume,
  type SkillGroup,
  type TemplateId,
} from "./resume";
import { normalizeResume } from "./sections";

/** Marker written into every saved draft and backup file. */
export const APP_ID = "resume-generator";
export const BACKUP_FORMAT = 1;

/** Guard against pathological files; far above anything the schema allows. */
const MAX_ITEMS = 200;

export interface DraftEnvelope {
  app: typeof APP_ID;
  format: number;
  savedAt: string;
  resume: Resume;
}

export type DecodeResult =
  | { ok: true; resume: Resume; repaired: boolean; truncated: boolean }
  | { ok: false; message: string; raw: string };

const asObject = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

const asText = (value: unknown): string => (typeof value === "string" ? value : "");

const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value.slice(0, MAX_ITEMS) : []);

const asTextList = (value: unknown): string[] =>
  asList(value).filter((item): item is string => typeof item === "string");

/**
 * Unknown or missing template names open in the default template, so an older
 * backup never fails to load just because it predates template switching.
 */
function coerceTemplate(raw: unknown): TemplateId {
  const value = asText(raw);
  return (TEMPLATE_IDS as readonly string[]).includes(value)
    ? (value as TemplateId)
    : DEFAULT_TEMPLATE_ID;
}

function coerceLink(raw: unknown): Link {
  const value = asObject(raw);
  return {
    id: asText(value.id) || createId("link"),
    label: asText(value.label),
    // Kept as typed. Normalisation happens at the render boundary so a
    // half-typed URL is never thrown away or rewritten under the user.
    url: asText(value.url),
  };
}

function coerceEntry(raw: unknown, prefix: string): Entry {
  const value = asObject(raw);
  return {
    id: asText(value.id) || createId(prefix),
    title: asText(value.title),
    subtitle: asText(value.subtitle),
    location: asText(value.location),
    startDate: asText(value.startDate),
    endDate: asText(value.endDate),
    bullets: asTextList(value.bullets),
  };
}

function coerceSkillGroup(raw: unknown): SkillGroup {
  const value = asObject(raw);
  return {
    id: asText(value.id) || createId("skill"),
    label: asText(value.label),
    items: asTextList(value.items),
  };
}

function coerceProject(raw: unknown): Project {
  const value = asObject(raw);
  return {
    id: asText(value.id) || createId("project"),
    name: asText(value.name),
    description: asText(value.description),
    url: asText(value.url),
  };
}

function coerceCustomSection(raw: unknown): CustomSection {
  const value = asObject(raw);
  return {
    id: asText(value.id) || createId("custom"),
    title: asText(value.title),
    items: asTextList(value.items),
  };
}

/**
 * Copies everything recognisable from `raw` into a resume. Unknown and
 * malformed parts are skipped instead of failing the whole draft.
 */
export function coerceResume(raw: unknown): Resume {
  const value = asObject(raw);
  const basics = asObject(value.basics);
  const resume: Resume = {
    version: 1,
    template: coerceTemplate(value.template),
    basics: {
      name: asText(basics.name),
      headline: asText(basics.headline),
      email: asText(basics.email),
      phone: asText(basics.phone),
      location: asText(basics.location),
      links: asList(basics.links).map(coerceLink),
    },
    summary: asText(value.summary),
    education: asList(value.education).map((entry) => coerceEntry(entry, "edu")),
    skills: asList(value.skills).map(coerceSkillGroup),
    experience: asList(value.experience).map((entry) => coerceEntry(entry, "exp")),
    projects: asList(value.projects).map(coerceProject),
    customSections: asList(value.customSections).map(coerceCustomSection),
    sectionOrder: asTextList(value.sectionOrder),
  };
  return normalizeResume(resume);
}

const RESUME_KEYS = [
  "basics",
  "summary",
  "education",
  "skills",
  "experience",
  "projects",
  "customSections",
  "sectionOrder",
];

/** True when the value looks like a resume or a backup envelope. */
function looksLikeResume(value: unknown): boolean {
  const object = asObject(value);
  return RESUME_KEYS.some((key) => key in object);
}

/** Serialises a draft for storage or download. Never validates, never throws. */
export function encodeResume(resume: Resume, savedAt = new Date().toISOString()): string {
  const envelope: DraftEnvelope = { app: APP_ID, format: BACKUP_FORMAT, savedAt, resume };
  return JSON.stringify(envelope, null, 2);
}

/**
 * Parses a stored draft or a backup file.
 *
 * `repaired` is true when the data did not pass the strict schema but was still
 * usable; the app then shows the validation messages instead of dropping it.
 */
export function decodeResume(text: string): DecodeResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, message: "That file is not valid JSON.", raw: text };
  }

  const envelope = asObject(parsed);
  // Accept both our envelope and a bare resume object.
  const payload = "resume" in envelope ? envelope.resume : parsed;
  if (!looksLikeResume(payload)) {
    return {
      ok: false,
      message: "That file does not contain resume data.",
      raw: text,
    };
  }

  const resume = coerceResume(payload);
  const truncated = countItems(payload) > countItems(resume);
  // Links that need normalising ("example.com") are reported as repaired, so
  // the editor shows the message instead of silently rewriting the user's text.
  const repaired = !resumeSchema.safeParse(payload).success;
  return { ok: true, resume, repaired, truncated };
}

function countItems(value: unknown): number {
  const object = asObject(value);
  return ["education", "skills", "experience", "projects", "customSections"].reduce(
    (total, key) => total + (Array.isArray(object[key]) ? (object[key] as unknown[]).length : 0),
    0,
  );
}

/** Links normalized for display, without touching the stored draft. */
export function normalizedLinks(resume: Resume): Link[] {
  return resume.basics.links.map((link) => ({ ...link, url: normalizeUrl(link.url) }));
}
