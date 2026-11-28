import { describe, expect, it } from "vitest";
import { sampleResume } from "./sample";
import {
  addCustomSection,
  blankResume,
  customSectionKey,
  deleteCustomSection,
  isResumeEmpty,
  moveItem,
  moveSection,
  normalizeSectionOrder,
  normalizeResume,
  sectionLabel,
} from "./sections";

describe("normalizeSectionOrder", () => {
  it("keeps the stored order and appends missing sections", () => {
    const order = normalizeSectionOrder({
      ...sampleResume,
      sectionOrder: ["experience", "custom:custom_1"],
    });
    expect(order.slice(0, 2)).toEqual(["experience", "custom:custom_1"]);
    expect(order).toContain("summary");
    expect(order).toContain("education");
    expect(order).toContain("skills");
    expect(order).toContain("projects");
    expect(new Set(order).size).toBe(order.length);
  });

  it("drops references to sections that no longer exist", () => {
    const order = normalizeSectionOrder({ ...sampleResume, sectionOrder: ["summary", "custom:gone"] });
    expect(order).not.toContain("custom:gone");
  });

  it("never hides an existing custom section", () => {
    const order = normalizeSectionOrder({ ...sampleResume, sectionOrder: ["summary"] });
    expect(order).toContain(customSectionKey("custom_1"));
  });
});

describe("moveItem", () => {
  it("moves within bounds and ignores moves outside them", () => {
    expect(moveItem(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
    expect(moveItem(["a", "b"], 0, -1)).toEqual(["a", "b"]);
    expect(moveItem(["a", "b"], 1, 1)).toEqual(["a", "b"]);
  });

  it("does not mutate the input", () => {
    const items = ["a", "b"];
    moveItem(items, 0, 1);
    expect(items).toEqual(["a", "b"]);
  });
});

describe("moveSection", () => {
  it("reorders the sections used by the template", () => {
    // Sample order: summary, education, skills, experience, projects, activities.
    const moved = moveSection(sampleResume, "experience", -1);
    expect(moved.sectionOrder.slice(0, 4)).toEqual(["summary", "education", "experience", "skills"]);

    const down = moveSection(sampleResume, "skills", 1);
    expect(down.sectionOrder.slice(0, 4)).toEqual(["summary", "education", "experience", "skills"]);
  });

  it("leaves the resume alone for an unknown key", () => {
    expect(moveSection(sampleResume, "nope", 1)).toBe(sampleResume);
  });
});

describe("custom sections", () => {
  it("adds a section and its order entry", () => {
    const next = addCustomSection(sampleResume, "Publications");
    const added = next.customSections.at(-1);
    expect(added?.title).toBe("Publications");
    expect(next.sectionOrder.at(-1)).toBe(customSectionKey(added!.id));
  });

  it("removes a section and its order entry", () => {
    const next = deleteCustomSection(sampleResume, "custom_1");
    expect(next.customSections).toHaveLength(0);
    expect(next.sectionOrder).not.toContain("custom:custom_1");
  });

  it("labels a section from its title", () => {
    expect(sectionLabel(sampleResume, "custom:custom_1")).toBe("Activities");
    expect(sectionLabel(sampleResume, "skills")).toBe("Skills");
    expect(sectionLabel(sampleResume, "custom:missing")).toBe("Untitled section");
  });
});

describe("empty state", () => {
  it("recognises a blank resume", () => {
    expect(isResumeEmpty(blankResume())).toBe(true);
    expect(isResumeEmpty(sampleResume)).toBe(false);
    expect(blankResume().sectionOrder).toHaveLength(5);
  });

  it("keeps the section order consistent", () => {
    const resume = normalizeResume({ ...sampleResume, sectionOrder: [] });
    expect(resume.sectionOrder).toHaveLength(6);
  });
});
