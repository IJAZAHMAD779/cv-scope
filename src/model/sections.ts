/**
 * Pure operations on resume data: reordering, adding, removing and keeping the
 * section list consistent. No React, no storage — so all of it is unit testable.
 */
import {
  DEFAULT_SECTION_ORDER,
  STANDARD_SECTIONS,
  createEmptyResume,
  createId,
  type CustomSection,
  type Entry,
  type Project,
  type Resume,
  type SkillGroup,
  type StandardSection,
} from "./resume";

/** Human labels for the standard sections. */
export const SECTION_LABELS: Record<StandardSection, string> = {
  summary: "Summary",
  education: "Education",
  skills: "Skills",
  experience: "Experience",
  projects: "Projects",
};

export const CUSTOM_PREFIX = "custom:";

export function isCustomSectionKey(key: string): boolean {
  return key.startsWith(CUSTOM_PREFIX);
}

export function customSectionId(key: string): string {
  return key.slice(CUSTOM_PREFIX.length);
}

/** The id a custom section uses inside `sectionOrder`. */
export function customSectionKey(id: string): string {
  return `${CUSTOM_PREFIX}${id}`;
}

/**
 * Makes `sectionOrder` usable by the editor: every standard section appears
 * once, every existing custom section appears once, and references to deleted
 * sections are dropped. Order is otherwise preserved.
 */
export function normalizeSectionOrder(resume: Resume): string[] {
  const wanted: string[] = [];
  const seen = new Set<string>();

  const add = (key: string) => {
    if (seen.has(key)) return;
    seen.add(key);
    wanted.push(key);
  };

  const customKeys = new Set(resume.customSections.map((section) => customSectionKey(section.id)));

  for (const key of resume.sectionOrder) {
    if (STANDARD_SECTIONS.includes(key as StandardSection) || customKeys.has(key)) add(key);
  }
  for (const key of DEFAULT_SECTION_ORDER) add(key);
  for (const key of customKeys) add(key);

  return wanted;
}

/** Returns a resume whose section order is consistent with its content. */
export function normalizeResume(resume: Resume): Resume {
  return { ...resume, sectionOrder: normalizeSectionOrder(resume) };
}

/** Label shown in the editor for a section key. */
export function sectionLabel(resume: Resume, key: string): string {
  if (isCustomSectionKey(key)) {
    const id = customSectionId(key);
    const section = resume.customSections.find((item) => item.id === id);
    return section?.title.trim() || "Untitled section";
  }
  return SECTION_LABELS[key as StandardSection] ?? key;
}

/** Moves an item inside an array, clamped to its bounds. */
export function moveItem<T>(items: readonly T[], index: number, offset: number): T[] {
  const target = index + offset;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return [...items];
  const copy = [...items];
  const [item] = copy.splice(index, 1);
  if (item !== undefined) copy.splice(target, 0, item);
  return copy;
}

export function replaceAt<T>(items: readonly T[], index: number, next: T): T[] {
  return items.map((item, position) => (position === index ? next : item));
}

export function removeAt<T>(items: readonly T[], index: number): T[] {
  return items.filter((_, position) => position !== index);
}

/** Reorders the section list, keeping the rest of the resume untouched. */
export function moveSection(resume: Resume, key: string, offset: number): Resume {
  const order = normalizeSectionOrder(resume);
  const index = order.indexOf(key);
  if (index === -1) return resume;
  return { ...resume, sectionOrder: moveItem(order, index, offset) };
}

/** Appends a custom section and shows it at the end of the resume. */
export function addCustomSection(resume: Resume, title = "New section"): Resume {
  const section: CustomSection = { id: createId("custom"), title, items: [""] };
  return {
    ...resume,
    customSections: [...resume.customSections, section],
    sectionOrder: [...normalizeSectionOrder(resume), customSectionKey(section.id)],
  };
}

/** Deletes a custom section and every reference to it. */
export function deleteCustomSection(resume: Resume, id: string): Resume {
  const customSections = resume.customSections.filter((section) => section.id !== id);
  const next = { ...resume, customSections, sectionOrder: normalizeSectionOrder({ ...resume, customSections }) };
  return next;
}

export function updateCustomSection(resume: Resume, id: string, patch: Partial<CustomSection>): Resume {
  return {
    ...resume,
    customSections: resume.customSections.map((section) =>
      section.id === id ? { ...section, ...patch, id } : section,
    ),
  };
}

/** New empty entry, used by the "add" buttons in the editor. */
export function createEntry(prefix: string): Entry {
  return {
    id: createId(prefix),
    title: "",
    subtitle: "",
    location: "",
    startDate: "",
    endDate: "",
    bullets: [""],
  };
}

export function createSkillGroup(): SkillGroup {
  return { id: createId("skill"), label: "", items: [""] };
}

export function createProject(): Project {
  return { id: createId("project"), name: "", description: "", url: "" };
}

/** True when the resume holds no user content at all. */
export function isResumeEmpty(resume: Resume): boolean {
  const basics = resume.basics;
  return (
    basics.name.trim() === "" &&
    basics.headline.trim() === "" &&
    basics.email.trim() === "" &&
    basics.phone.trim() === "" &&
    basics.location.trim() === "" &&
    basics.links.length === 0 &&
    resume.summary.trim() === "" &&
    resume.education.length === 0 &&
    resume.skills.length === 0 &&
    resume.experience.length === 0 &&
    resume.projects.length === 0 &&
    resume.customSections.length === 0
  );
}

/** A blank resume with a normalised section order, for the "start over" action. */
export function blankResume(): Resume {
  return normalizeResume(createEmptyResume());
}
