import { describe, expect, it } from "vitest";
import { completenessHints, firstIssue, issuesFor, validateResume } from "./validate";
import { sampleResume } from "./sample";
import { blankResume } from "./sections";

describe("validateResume", () => {
  it("reports nothing for a valid resume", () => {
    expect(validateResume(sampleResume)).toEqual([]);
  });

  it("reports an unsafe link at its field path", () => {
    const issues = validateResume({
      ...sampleResume,
      basics: {
        ...sampleResume.basics,
        links: [{ id: "l1", label: "x", url: "javascript:alert(1)" }],
      },
    });
    expect(issues).toHaveLength(1);
    expect(issues[0]?.path).toBe("basics.links.0.url");
    expect(firstIssue(issues, "basics.links.0.url")).toMatch(/http, https and mailto/);
    expect(issuesFor(issues, "basics")).toHaveLength(1);
  });

  it("reports array item problems with an index", () => {
    const issues = validateResume({
      ...sampleResume,
      experience: [{ ...sampleResume.experience[0]!, bullets: ["x".repeat(601)] }],
    });
    expect(issues[0]?.path).toBe("experience.0.bullets.0");
  });

  it("treats an empty resume as valid, only as incomplete", () => {
    const empty = blankResume();
    expect(validateResume(empty)).toEqual([]);
    expect(completenessHints(empty).map((hint) => hint.path)).toContain("basics.name");
  });

  it("stops suggesting once the basics are filled in", () => {
    const paths = completenessHints(sampleResume).map((hint) => hint.path);
    expect(paths).not.toContain("basics.name");
    expect(paths).not.toContain("experience");
  });
});
