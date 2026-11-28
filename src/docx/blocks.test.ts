/**
 * Content rules for the DOCX export.
 *
 * These tests never build a file: they pin down *what* goes into the document —
 * order, headings, skipped blanks, link safety, character handling — which is
 * the part that must stay identical to the PDF.
 */
import { describe, expect, it } from "vitest";
import {
  blockText,
  buildResumeDocument,
  dateRange,
  sanitizeDocxText,
  type DocBlock,
  type RunSpec,
} from "./blocks";
import { sampleResume } from "../model/sample";
import { blankResume, addCustomSection, createEntry, createProject, createSkillGroup } from "../model/sections";
import type { Resume } from "../model/resume";

const headings = (blocks: DocBlock[]) =>
  blocks.filter((block): block is Extract<DocBlock, { kind: "heading" }> => block.kind === "heading").map((b) => b.text);

const bullets = (blocks: DocBlock[]) =>
  blocks
    .filter((block): block is Extract<DocBlock, { kind: "bullets" }> => block.kind === "bullets")
    .flatMap((block) => block.items.map((item) => item.map((run) => run.text).join("")));

const allRuns = (blocks: DocBlock[]): RunSpec[] =>
  blocks.flatMap((block) => {
    switch (block.kind) {
      case "contact":
      case "paragraph":
        return block.runs;
      case "row":
        return [...block.left, ...(block.right ?? [])];
      case "bullets":
        return block.items.flat();
      default:
        return [];
    }
  });

const texts = (blocks: DocBlock[]) => blocks.map(blockText);

/** A resume with one of everything, for the "skip the blanks" tests. */
function resumeWith(patch: Partial<Resume>): Resume {
  return { ...blankResume(), ...patch };
}

describe("buildResumeDocument", () => {
  it("starts with the header and keeps the section order", () => {
    const blocks = buildResumeDocument(sampleResume);
    const flat = texts(blocks);

    expect(flat[0]).toBe("ALEX RIVERA");
    // Header contacts, then the sections in exactly the stored order.
    expect(headings(blocks)).toEqual([
      "OBJECTIVE",
      "EDUCATION",
      "SKILLS",
      "EXPERIENCE",
      "PROJECTS",
      "ACTIVITIES",
    ]);
    expect(flat.indexOf("OBJECTIVE")).toBeLessThan(flat.indexOf("EDUCATION"));
    expect(flat.indexOf("EXPERIENCE")).toBeLessThan(flat.indexOf("PROJECTS"));
  });

  it("uses the PDF's label for the summary section", () => {
    const blocks = buildResumeDocument(sampleResume);
    expect(headings(blocks)[0]).toBe("OBJECTIVE");
  });

  it("orders sections exactly as sectionOrder says, custom sections included", () => {
    const resume: Resume = {
      ...sampleResume,
      sectionOrder: ["custom:custom_1", "experience", "summary", "projects", "skills", "education"],
    };
    expect(headings(buildResumeDocument(resume))).toEqual([
      "ACTIVITIES",
      "EXPERIENCE",
      "OBJECTIVE",
      "PROJECTS",
      "SKILLS",
      "EDUCATION",
    ]);
  });

  it("keeps entry order inside a section", () => {
    const resume: Resume = {
      ...sampleResume,
      experience: [
        { ...createEntry("exp"), title: "Third", subtitle: "C" },
        { ...createEntry("exp"), title: "First", subtitle: "A" },
        { ...createEntry("exp"), title: "Second", subtitle: "B" },
      ],
    };
    const flat = texts(buildResumeDocument(resume)).join("\n");
    expect(flat.indexOf("Third")).toBeLessThan(flat.indexOf("First"));
    expect(flat.indexOf("First")).toBeLessThan(flat.indexOf("Second"));
  });

  it("writes experience bullets as bullets, and education notes as paragraphs", () => {
    const blocks = buildResumeDocument(sampleResume);
    expect(bullets(blocks)).toContain(
      "Led the migration of the billing service to Go, cutting p95 latency from 420 ms to 90 ms.",
    );
    // Education notes stay plain lines, matching the PDF.
    const paragraphTexts = blocks
      .filter((block): block is Extract<DocBlock, { kind: "paragraph" }> => block.kind === "paragraph")
      .map((block) => block.runs.map((run) => run.text).join(""));
    expect(paragraphTexts).toContain("Relevant coursework: Distributed Systems, Databases, Compilers.");
  });

  it("drops blank bullets instead of writing empty list items", () => {
    const resume: Resume = {
      ...sampleResume,
      customSections: [],
      sectionOrder: sampleResume.sectionOrder.filter((key) => !key.startsWith("custom:")),
      experience: [{ ...sampleResume.experience[0]!, bullets: ["Kept", "   ", "", "Also kept"] }],
    };
    expect(bullets(buildResumeDocument(resume))).toEqual(["Kept", "Also kept"]);
  });

  it("skips empty sections entirely", () => {
    expect(buildResumeDocument(blankResume())).toEqual([]);
  });

  it("keeps a section that has content and leaves out the empty ones", () => {
    const resume = resumeWith({ summary: "Only a summary." });
    expect(headings(buildResumeDocument(resume))).toEqual(["OBJECTIVE"]);
  });

  it("skips entries that would print nothing, and keeps the ones that print something", () => {
    const resume = resumeWith({
      experience: [
        { ...createEntry("exp"), title: "Real role" },
        createEntry("exp"),
        { ...createEntry("exp"), title: "", subtitle: "", bullets: ["", "  "] },
      ],
    });
    const flat = texts(buildResumeDocument(resume));
    expect(flat.filter((text) => text.includes("Real role"))).toHaveLength(1);
    // One heading plus one row for the single real entry; nothing for the blanks.
    expect(flat).toEqual(["EXPERIENCE", "Real role"]);
  });

  it("skips blank fields inside a kept entry", () => {
    const resume = resumeWith({
      experience: [{ ...createEntry("exp"), title: "Only a title", startDate: "", endDate: "" }],
    });
    const blocks = buildResumeDocument(resume);
    const rows = blocks.filter((block) => block.kind === "row") as Array<Extract<DocBlock, { kind: "row" }>>;
    expect(rows).toHaveLength(1);
    expect(rows[0]?.right).toBeUndefined();
  });

  it("formats date ranges like the PDF", () => {
    const base = createEntry("exp");
    expect(dateRange({ ...base, startDate: "2020", endDate: "2022" })).toBe("2020 – 2022");
    expect(dateRange({ ...base, startDate: "2020", endDate: "" })).toBe("2020");
    expect(dateRange({ ...base, startDate: "", endDate: "2022" })).toBe("2022");
    expect(dateRange({ ...base, startDate: "", endDate: "" })).toBe("");
  });

  it("writes skills as label plus comma-joined items, skipping empty groups", () => {
    const resume = resumeWith({
      skills: [
        { ...createSkillGroup(), label: "Languages", items: ["Go", "", "SQL"] },
        { ...createSkillGroup(), label: "Empty", items: [""] },
      ],
    });
    const flat = texts(buildResumeDocument(resume));
    expect(flat).toEqual(["SKILLS", "Languages: Go, SQL"]);
  });

  it("links a project to its URL and keeps the description", () => {
    const resume = resumeWith({
      projects: [createProject()],
    });
    resume.projects = [
      { ...createProject(), name: "Ledger", description: "A bookkeeping API.", url: "https://example.com/ledger" },
    ];
    const runs = allRuns(buildResumeDocument(resume));
    const linked = runs.find((run) => run.text === "Ledger");
    expect(linked?.url).toBe("https://example.com/ledger");
    expect(linked?.bold).toBe(true);
    expect(blockText(buildResumeDocument(resume)[1]!)).toContain("A bookkeeping API.");
  });

  it("renders a project that has only a URL as a link instead of an empty line", () => {
    const resume = resumeWith({ projects: [{ ...createProject(), url: "https://example.com/only" }] });
    const runs = allRuns(buildResumeDocument(resume));
    expect(runs.map((run) => run.url)).toContain("https://example.com/only");
  });

  it("custom sections appear where they are ordered and keep their items", () => {
    let resume = blankResume();
    resume = addCustomSection(resume, "Publications");
    const section = resume.customSections[0]!;
    resume = {
      ...resume,
      customSections: [{ ...section, items: ["A paper", "", "Another paper"] }],
    };
    const blocks = buildResumeDocument(resume);
    expect(headings(blocks)).toEqual(["PUBLICATIONS"]);
    expect(bullets(blocks)).toEqual(["A paper", "Another paper"]);
  });

  it("skips a custom section that has no items, like the PDF does", () => {
    let resume = addCustomSection(blankResume(), "Empty custom");
    const section = resume.customSections[0]!;
    resume = { ...resume, customSections: [{ ...section, items: ["", "  "] }] };
    expect(buildResumeDocument(resume)).toEqual([]);
  });
});

describe("link safety", () => {
  const linkResume = (url: string): Resume =>
    resumeWith({
      basics: { ...blankResume().basics, name: "Link Person", links: [{ id: "l1", label: "Portfolio", url }] },
    });

  it("keeps http, https and mailto links", () => {
    for (const url of ["https://example.com", "http://example.com", "mailto:hi@example.com"]) {
      const runs = allRuns(buildResumeDocument(linkResume(url)));
      expect(runs.find((run) => run.text === "Portfolio")?.url, url).toBe(url);
    }
  });

  it("drops unsafe schemes, leaving the label as plain text", () => {
    const unsafe = [
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
      "JaVaScRiPt:alert(1)",
    ];
    for (const url of unsafe) {
      const runs = allRuns(buildResumeDocument(linkResume(url)));
      const run = runs.find((item) => item.text === "Portfolio");
      expect(run?.url, url).toBeUndefined();
      expect(run?.text, url).toBe("Portfolio");
    }
  });

  it("turns the email address into a mailto link", () => {
    const runs = allRuns(buildResumeDocument(sampleResume));
    expect(runs.find((run) => run.text === "alex.rivera@example.com")?.url).toBe(
      "mailto:alex.rivera@example.com",
    );
  });

  it("never emits a URL that did not pass the shared check", () => {
    const resume = resumeWith({
      basics: {
        ...blankResume().basics,
        name: "Mixed",
        links: [
          { id: "a", label: "Good", url: "https://example.com" },
          { id: "b", label: "Bad", url: "javascript:alert(1)" },
        ],
      },
    });
    for (const run of allRuns(buildResumeDocument(resume))) {
      if (run.url !== undefined) expect(run.url).toMatch(/^(https?:|mailto:)/);
    }
  });
});

describe("text handling", () => {
  it("removes control characters that would corrupt the file", () => {
    expect(sanitizeDocxText("A\u0000B\u0007C\u001FD")).toBe("A B C D");
    expect(sanitizeDocxText("bell\u0008here")).toBe("bell here");
  });

  it("collapses line breaks and tabs into single spaces", () => {
    expect(sanitizeDocxText("line one\nline two")).toBe("line one line two");
    expect(sanitizeDocxText("a\r\nb\tc")).toBe("a b c");
    expect(sanitizeDocxText("  padded   text  ")).toBe("padded text");
  });

  it("drops unpaired surrogates but keeps emoji", () => {
    expect(sanitizeDocxText("bad\uD800half")).toBe("bad half");
    expect(sanitizeDocxText("good 👍 emoji")).toBe("good 👍 emoji");
  });

  it("keeps non-English text exactly as typed", () => {
    const text = "Zoë 张伟محمد Ångström";
    expect(sanitizeDocxText(text)).toBe(text);
  });

  it("keeps non-breaking spaces inside a line", () => {
    expect(sanitizeDocxText("10\u00A0km")).toBe("10\u00A0km");
  });

  it("carries non-English and special characters into the document", () => {
    const resume = resumeWith({
      basics: { ...blankResume().basics, name: "张伟 & Zoë <dev>", headline: "Ingénieur — «systèmes»" },
      summary: "Résumé en français. العربية: نص. 日本語のテキスト.",
    });
    const flat = texts(buildResumeDocument(resume)).join("\n");
    expect(flat).toContain("张伟 & ZOË <DEV>");
    expect(flat).toContain("Ingénieur — «systèmes»");
    expect(flat).toContain("العربية");
  });

  it("strips control characters out of resume fields", () => {
    const resume = resumeWith({
      basics: { ...blankResume().basics, name: "Cont\u0000rol" },
      summary: "Sum\u0007mary text",
    });
    const flat = texts(buildResumeDocument(resume)).join("\n");
    expect(flat).toContain("CONT ROL");
    expect(flat).toContain("Sum mary text");
    expect(flat).not.toMatch(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/);
  });
});

describe("long resumes", () => {
  it("keeps every entry of a long resume, in order", () => {
    const experience = Array.from({ length: 20 }, (_, index) => ({
      ...createEntry("exp"),
      title: `Role ${index + 1}`,
      subtitle: `Company ${index + 1}`,
      startDate: `20${String(index).padStart(2, "0")}`,
      endDate: "2025",
      bullets: [`Bullet ${index + 1}a`, `Bullet ${index + 1}b`],
    }));
    const resume = resumeWith({ experience, summary: "A long career." });

    const blocks = buildResumeDocument(resume);
    const flat = texts(blocks).join("\n");
    for (let index = 1; index <= 20; index += 1) {
      expect(flat).toContain(`Role ${index}`);
      expect(flat).toContain(`Bullet ${index}a`);
    }
    expect(flat.indexOf("Role 20")).toBeGreaterThan(flat.indexOf("Role 19"));
    expect(bullets(blocks)).toHaveLength(40);
  });
});
