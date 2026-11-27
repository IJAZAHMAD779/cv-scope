import { describe, expect, it } from "vitest";
import { coerceResume, decodeResume, encodeResume } from "./draft";
import { sampleResume } from "./sample";
import { createEmptyResume } from "./resume";

describe("encodeResume / decodeResume", () => {
  it("round-trips a resume without changing it", () => {
    const decoded = decodeResume(encodeResume(sampleResume));
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.resume).toEqual(sampleResume);
    expect(decoded.repaired).toBe(false);
    expect(decoded.truncated).toBe(false);
  });

  it("accepts a bare resume object", () => {
    const decoded = decodeResume(JSON.stringify(sampleResume));
    expect(decoded.ok && decoded.resume.basics.name).toBe("Alex Rivera");
  });

  it("keeps an unfinished link exactly as typed", () => {
    const draft = {
      ...sampleResume,
      basics: { ...sampleResume.basics, links: [{ id: "l1", label: "x", url: "linkedin.com/in/" }] },
    };
    const decoded = decodeResume(encodeResume(draft));
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    // Stored as typed; it is normalised to https:// later, at the render boundary.
    expect(decoded.resume.basics.links[0]?.url).toBe("linkedin.com/in/");
    expect(decoded.repaired).toBe(false);
  });

  it("keeps an unsafe link and reports it instead of dropping it", () => {
    const draft = {
      ...sampleResume,
      basics: { ...sampleResume.basics, links: [{ id: "l1", label: "bad", url: "javascript:alert(1)" }] },
    };
    const decoded = decodeResume(encodeResume(draft));
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.resume.basics.links[0]?.url).toBe("javascript:alert(1)");
    expect(decoded.repaired).toBe(true);
  });

  it("repairs missing and wrong-typed fields instead of failing", () => {
    const decoded = decodeResume(
      JSON.stringify({ basics: { name: "Ada" }, experience: [{ title: 42, bullets: "nope" }] }),
    );
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.resume.basics.name).toBe("Ada");
    expect(decoded.resume.basics.email).toBe("");
    expect(decoded.resume.experience).toHaveLength(1);
    expect(decoded.resume.experience[0]?.title).toBe("");
    expect(decoded.resume.experience[0]?.bullets).toEqual([]);
    expect(decoded.resume.sectionOrder).toContain("experience");
  });

  it("rejects files that are not JSON or not resumes", () => {
    const broken = decodeResume("{ not json");
    expect(broken.ok).toBe(false);
    expect(!broken.ok && broken.raw).toBe("{ not json");

    const wrong = decodeResume(JSON.stringify({ hello: "world" }));
    expect(wrong.ok).toBe(false);
    expect(!wrong.ok && wrong.message).toMatch(/does not contain resume data/);
  });

  it("caps absurdly large files", () => {
    const huge = {
      ...createEmptyResume(),
      experience: Array.from({ length: 300 }, (_, index) => ({
        id: `e${index}`,
        title: "Role",
        subtitle: "",
        location: "",
        startDate: "",
        endDate: "",
        bullets: [],
      })),
    };
    const decoded = decodeResume(JSON.stringify(huge));
    expect(decoded.ok && decoded.truncated).toBe(true);
    expect(decoded.ok && decoded.resume.experience).toHaveLength(200);
  });
});

describe("coerceResume", () => {
  it("always returns the full shape", () => {
    const resume = coerceResume({});
    expect(resume.basics.name).toBe("");
    expect(resume.sectionOrder).toHaveLength(5);
    expect(resume.experience).toEqual([]);
  });

  it("gives entries ids when they are missing", () => {
    const resume = coerceResume({ experience: [{ title: "Engineer" }] });
    expect(resume.experience[0]?.id).toBeTruthy();
  });
});

describe("template preference in saved data", () => {
  it("survives a save and a reload", () => {
    const chosen = { ...sampleResume, template: "engineeringresumes" as const };
    const decoded = decodeResume(encodeResume(chosen));
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.resume.template).toBe("engineeringresumes");
    expect(decoded.repaired).toBe(false);
  });

  it("writes the choice into the backup file itself", () => {
    const backup = encodeResume({ ...sampleResume, template: "engineeringresumes" });
    expect(backup).toContain('"template": "engineeringresumes"');
  });

  it("opens drafts written before templates existed in FAANGPath", () => {
    const { template: _template, ...older } = sampleResume;
    const decoded = decodeResume(JSON.stringify({ app: "resume-generator", format: 1, savedAt: "2025-01-01T00:00:00.000Z", resume: older }));
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.resume.template).toBe("faangpath");
    // Nothing else was changed by the addition.
    expect(decoded.resume.basics.name).toBe(sampleResume.basics.name);
    expect(decoded.resume.sectionOrder).toEqual(sampleResume.sectionOrder);
  });

  it("falls back to FAANGPath for an unknown template name", () => {
    const crafted = decodeResume(JSON.stringify({ ...sampleResume, template: "something-newer" }));
    expect(crafted.ok && crafted.resume.template).toBe("faangpath");
  });
});
