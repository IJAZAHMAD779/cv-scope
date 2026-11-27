// @vitest-environment jsdom
/**
 * Inspects the real .docx bytes.
 *
 * These tests unzip the file the browser would download and read its OOXML, so
 * they catch the things a block-level test cannot: a heading that is only bold
 * text instead of a Heading style, a bullet that is only a "•" character, a
 * link that is blue text with no relationship, a stray control character that
 * makes Word call the file corrupt.
 */
import { describe, expect, it } from "vitest";
import { unzipSync } from "fflate";
import { createDocxBlob, loadDocxLibrary, resetDocxLibrary } from "./export";
import { sampleResume } from "../model/sample";
import { addCustomSection, blankResume, createEntry } from "../model/sections";
import type { Resume } from "../model/resume";

const WORD_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

/**
 * Reads a Blob without relying on `Blob.arrayBuffer`, which this jsdom build
 * does not implement. FileReader is what the app itself uses for file input.
 */
function blobBytes(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error ?? new Error("The blob could not be read."));
    reader.readAsArrayBuffer(blob);
  });
}

interface OpenedDocx {
  bytes: Uint8Array;
  mime: string;
  files: Record<string, Uint8Array>;
  /** Parsed XML, so well-formedness is enforced by the parser itself. */
  document: Document;
  rels: Document;
  numbering: Document;
  styles: Document;
  documentXml: string;
}

async function openDocx(resume: Resume): Promise<OpenedDocx> {
  const blob = await createDocxBlob(resume);
  const bytes = await blobBytes(blob);
  const files = unzipSync(bytes);
  const text = (name: string): string => {
    const file = files[name];
    if (!file) throw new Error(`${name} is missing from the .docx`);
    return new TextDecoder().decode(file);
  };
  const parse = (name: string): Document => {
    const parsed = new DOMParser().parseFromString(text(name), "application/xml");
    const error = parsed.getElementsByTagName("parsererror")[0];
    if (error) throw new Error(`${name} is not well-formed XML: ${error.textContent?.slice(0, 300)}`);
    return parsed;
  };
  return {
    bytes,
    mime: blob.type,
    files,
    document: parse("word/document.xml"),
    rels: parse("word/_rels/document.xml.rels"),
    numbering: parse("word/numbering.xml"),
    styles: parse("word/styles.xml"),
    documentXml: text("word/document.xml"),
  };
}

/** All visible text, in document order. */
function textsOf(doc: Document): string[] {
  return [...doc.getElementsByTagName("w:t")].map((node) => node.textContent ?? "");
}

/** The paragraphs that carry a given paragraph style. */
function paragraphsWithStyle(doc: Document, styleId: string): Element[] {
  return [...doc.getElementsByTagName("w:p")].filter(
    (paragraph) =>
      paragraph.getElementsByTagName("w:pStyle")[0]?.getAttribute("w:val") === styleId,
  );
}

const paragraphText = (paragraph: Element): string =>
  [...paragraph.getElementsByTagName("w:t")].map((node) => node.textContent ?? "").join("");

/** Paragraphs that Word will render with a bullet. */
function bulletParagraphs(doc: Document): Element[] {
  return [...doc.getElementsByTagName("w:p")].filter(
    (paragraph) => paragraph.getElementsByTagName("w:numPr").length > 0,
  );
}

function linkTargets(rels: Document): string[] {
  return [...rels.getElementsByTagName("Relationship")]
    .filter((node) => node.getAttribute("Type")?.endsWith("/hyperlink"))
    .map((node) => node.getAttribute("Target") ?? "");
}

describe("the .docx package", () => {
  it("is a zip with a Word document and the parts Word expects", async () => {
    const docx = await openDocx(sampleResume);

    expect(String.fromCharCode(...docx.bytes.slice(0, 2))).toBe("PK");
    expect(docx.mime).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    for (const part of ["[Content_Types].xml", "word/document.xml", "word/styles.xml", "word/numbering.xml"]) {
      expect(Object.keys(docx.files), part).toContain(part);
    }
    expect(docx.bytes.byteLength).toBeGreaterThan(5_000);
  });

  it("is one column of real text: no tables, text boxes, images or drawings", async () => {
    const docx = await openDocx(sampleResume);

    expect(docx.document.getElementsByTagName("w:tbl")).toHaveLength(0);
    expect(docx.document.getElementsByTagName("w:txbxContent")).toHaveLength(0);
    expect(docx.document.getElementsByTagName("w:drawing")).toHaveLength(0);
    expect(docx.document.getElementsByTagName("w:pict")).toHaveLength(0);
    expect(Object.keys(docx.files).filter((name) => name.startsWith("word/media"))).toEqual([]);
    // Everything readable is in real <w:t> runs.
    expect(textsOf(docx.document).length).toBeGreaterThan(20);
  });
});

describe("headings", () => {
  it("marks every section as a Heading 1, in the stored order", async () => {
    const docx = await openDocx(sampleResume);
    const headings = paragraphsWithStyle(docx.document, "Heading1").map(paragraphText);

    expect(headings).toEqual(["OBJECTIVE", "EDUCATION", "SKILLS", "EXPERIENCE", "PROJECTS", "ACTIVITIES"]);
  });

  it("defines Heading 1 as a real outline level, so Word's navigation works", async () => {
    const docx = await openDocx(sampleResume);
    const heading = [...docx.styles.getElementsByTagName("w:style")].find(
      (style) => style.getAttribute("w:styleId") === "Heading1",
    );

    expect(heading).toBeTruthy();
    expect(heading!.getElementsByTagName("w:outlineLvl")[0]?.getAttribute("w:val")).toBe("0");
    expect(heading!.getElementsByTagName("w:b").length).toBeGreaterThan(0);
  });

  it("keeps the name as a title line, above every heading", async () => {
    const docx = await openDocx(sampleResume);
    const texts = textsOf(docx.document);
    expect(texts[0]).toBe("ALEX RIVERA");
    expect(texts.indexOf("ALEX RIVERA")).toBeLessThan(texts.indexOf("OBJECTIVE"));
  });
});

describe("lists", () => {
  it("writes bullets as a real numbered list, not as characters", async () => {
    const docx = await openDocx(sampleResume);
    const bullets = bulletParagraphs(docx.document).map(paragraphText);

    expect(bullets).toHaveLength(7); // 3 + 3 experience bullets, 1 custom-section item
    expect(bullets[0]).toContain("Led the migration of the billing service to Go");
    // The marker comes from numbering.xml, so the text itself has no bullet.
    for (const item of bullets) expect(item.startsWith("•")).toBe(false);
    expect(docx.numbering.getElementsByTagName("w:numFmt")[0]?.getAttribute("w:val")).toBe("bullet");
  });

  it("keeps education notes as paragraphs, like the PDF", async () => {
    const docx = await openDocx(sampleResume);
    const notes = textsOf(docx.document).filter((text) => text.startsWith("Relevant coursework"));
    expect(notes).toHaveLength(1);
    const bulletTexts = bulletParagraphs(docx.document).map(paragraphText);
    expect(bulletTexts).not.toContain("Relevant coursework: Distributed Systems, Databases, Compilers.");
  });
});

describe("links", () => {
  it("makes the email and each profile link a Word hyperlink", async () => {
    const docx = await openDocx(sampleResume);
    const targets = linkTargets(docx.rels);

    expect(targets).toContain("mailto:alex.rivera@example.com");
    expect(targets).toContain("https://linkedin.com/in/alexrivera");
    expect(targets).toContain("https://github.com/arivera");
    expect(targets).toContain("https://github.com/arivera/openledger");

    // A relationship is only half of it: the text must be wrapped in w:hyperlink.
    const hyperlinks = [...docx.document.getElementsByTagName("w:hyperlink")];
    expect(hyperlinks).toHaveLength(targets.length);
    for (const node of hyperlinks) {
      expect(node.getAttribute("r:id")).toBeTruthy();
      expect(node.getElementsByTagNameNS(WORD_NS, "t").length).toBeGreaterThan(0);
    }
  });

  it("marks every relationship as external and only uses allowed schemes", async () => {
    const docx = await openDocx(sampleResume);
    const relationships = [...docx.rels.getElementsByTagName("Relationship")].filter((node) =>
      node.getAttribute("Type")?.endsWith("/hyperlink"),
    );

    for (const node of relationships) {
      expect(node.getAttribute("TargetMode")).toBe("External");
      expect(node.getAttribute("Target")).toMatch(/^(https?:|mailto:)/);
    }
  });

  it("never writes an unsafe link into the file", async () => {
    const resume: Resume = {
      ...sampleResume,
      basics: {
        ...sampleResume.basics,
        links: [
          { id: "good", label: "Good", url: "https://example.com/ok" },
          { id: "bad", label: "Bad", url: "javascript:alert(1)" },
        ],
      },
    };
    const docx = await openDocx(resume);

    expect(linkTargets(docx.rels)).toContain("https://example.com/ok");
    expect(docx.documentXml).not.toContain("javascript:");
    expect(linkTargets(docx.rels).some((target) => target.startsWith("javascript:"))).toBe(false);
    // The label survives as plain text, so no information is lost.
    expect(textsOf(docx.document)).toContain("Bad");
  });

  it("hides the link from the document when only the URL is unsafe", async () => {
    const resume: Resume = {
      ...sampleResume,
      projects: [{ id: "p1", name: "Risky", description: "Should not link.", url: "data:text/html,<b>x</b>" }],
    };
    const docx = await openDocx(resume);

    expect(docx.documentXml).not.toContain("data:text/html");
    expect(textsOf(docx.document)).toContain("Risky");
  });
});

describe("custom and empty content", () => {
  it("includes a custom section with its heading and items", async () => {
    let resume = blankResume();
    resume = addCustomSection(resume, "Publications");
    const section = resume.customSections[0]!;
    resume = { ...resume, customSections: [{ ...section, items: ["Paper one", "Paper two"] }] };

    const docx = await openDocx(resume);
    expect(paragraphsWithStyle(docx.document, "Heading1").map(paragraphText)).toEqual(["PUBLICATIONS"]);
    expect(bulletParagraphs(docx.document).map(paragraphText)).toEqual(["Paper one", "Paper two"]);
  });

  it("leaves out sections and entries that are empty", async () => {
    const resume: Resume = {
      ...blankResume(),
      basics: { ...blankResume().basics, name: "Only A Name" },
      experience: [{ ...createEntry("exp"), title: "Kept" }, createEntry("exp")],
    };
    const docx = await openDocx(resume);
    const texts = textsOf(docx.document);

    expect(texts).toContain("ONLY A NAME");
    expect(texts).toContain("EXPERIENCE");
    expect(texts).toContain("Kept");
    expect(paragraphsWithStyle(docx.document, "Heading1")).toHaveLength(1);
    // The blank entry contributes no paragraph at all.
    expect(texts.filter((text) => text.trim() === "")).toEqual([]);
  });

  it("still produces a valid, openable file for a completely empty resume", async () => {
    const docx = await openDocx(blankResume());
    expect(textsOf(docx.document)).toEqual([]);
    expect(docx.document.getElementsByTagName("w:sectPr").length).toBeGreaterThan(0);
  });
});

describe("characters", () => {
  it("keeps non-English text and escapes XML special characters", async () => {
    const resume: Resume = {
      ...blankResume(),
      basics: { ...blankResume().basics, name: "张伟 & Zoë <dev>", headline: "Ingénieur — «systèmes»" },
      summary: "Résumé. العربية: نص عربي. 日本語のテキスト. Café.",
    };
    const docx = await openDocx(resume);
    const texts = textsOf(docx.document);

    // The parser decoded the entities, so this is the text Word will show.
    expect(texts).toContain("张伟 & ZOË <DEV>");
    expect(texts).toContain("Ingénieur — «systèmes»");
    expect(texts.join(" ")).toContain("العربية");
    expect(texts.join(" ")).toContain("日本語のテキスト");
    // ...and the raw XML really was escaped rather than left dangling.
    expect(docx.documentXml).toContain("&amp;");
    expect(docx.documentXml).toContain("&lt;");
  });

  it("removes invalid control characters instead of producing a corrupt file", async () => {
    const resume: Resume = {
      ...blankResume(),
      basics: { ...blankResume().basics, name: "Control\u0000\u0007Name" },
      summary: "Text with \u0001\u0002\u001F bad characters and \u000B a vertical tab.",
    };
    const docx = await openDocx(resume);

    // openDocx parses the XML, so a stray control character would fail here too.
    expect(docx.documentXml).not.toMatch(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/);
    expect(textsOf(docx.document).join(" ")).toContain("CONTROL NAME");
    expect(textsOf(docx.document).join(" ")).toContain("Text with bad characters");
  });

  it("keeps emoji out of the way of nothing: they survive as text", async () => {
    const resume: Resume = { ...blankResume(), summary: "Shipped 🚀 twice 👍" };
    const docx = await openDocx(resume);
    expect(textsOf(docx.document).join(" ")).toContain("🚀");
  });
});

describe("long resumes", () => {
  it("writes every entry, in order, and stays a valid file", async () => {
    const experience = Array.from({ length: 20 }, (_, index) => ({
      ...createEntry("exp"),
      title: `Role ${index + 1}`,
      subtitle: `Company ${index + 1}`,
      startDate: "2020",
      endDate: "2025",
      bullets: ["First bullet", "Second bullet"],
    }));
    const docx = await openDocx({ ...blankResume(), experience });

    const texts = textsOf(docx.document);
    for (let index = 1; index <= 20; index += 1) expect(texts).toContain(`Role ${index}`);
    expect(texts.indexOf("Role 20")).toBeGreaterThan(texts.indexOf("Role 19"));
    expect(bulletParagraphs(docx.document)).toHaveLength(40);
  });
});

describe("the lazy loader", () => {
  it("loads the writer once and reuses it", async () => {
    resetDocxLibrary();
    const first = await loadDocxLibrary();
    const second = await loadDocxLibrary();
    expect(second).toBe(first);
    expect(typeof first.Packer.toBlob).toBe("function");
  });

  it("still loads and packs after a reset, so a retry is possible", async () => {
    await loadDocxLibrary();
    resetDocxLibrary();
    const reloaded = await loadDocxLibrary();
    expect(typeof reloaded.Packer.toBlob).toBe("function");
    // And the reloaded writer still produces a real file.
    const blob = await createDocxBlob(sampleResume);
    expect(blob.size).toBeGreaterThan(5_000);
  });
});
