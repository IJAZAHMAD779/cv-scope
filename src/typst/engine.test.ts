/**
 * End-to-end tests for the Typst pipeline.
 *
 * These run the same engine code the browser uses, with the wasm modules and
 * fonts read from disk instead of fetched. Every template gets the same checks
 * — real text (not an image), read order, clickable links, page size, its own
 * fonts, injection safety — plus assertions for the layout it is known for.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { createEngine, type TypstEngine } from "./engine";
import { CLASSIC, ENGINEERINGRESUMES, FAANGPATH, type Template } from "../templates/registry";
import { serializeResume } from "../model/resume";
import { sampleResume } from "../model/sample";
import { blankResume } from "../model/sections";
import { createEmptyResume } from "../model/resume";

const root = process.cwd();
const readBytes = (path: string) => new Uint8Array(readFileSync(join(root, path)));

/**
 * One engine per template, built with exactly the fonts that template declares
 * — so a missing or misnamed font file fails the test instead of being papered
 * over by another family.
 */
const engines = new Map<string, TypstEngine>();

async function engineFor(template: Template): Promise<TypstEngine> {
  const cached = engines.get(template.id);
  if (cached) return cached;
  const created = await createEngine({
    compilerWasm: async () =>
      readBytes("node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm"),
    rendererWasm: async () =>
      readBytes("node_modules/@myriaddreamin/typst-ts-renderer/pkg/typst_ts_renderer_bg.wasm"),
    fonts: async () => template.fonts.map((font) => readBytes(`public/fonts/${font.file}`)),
  });
  engines.set(template.id, created);
  return created;
}

interface PdfText {
  pages: number;
  size: { width: number; height: number };
  text: string;
  links: string[];
  fonts: string[];
}

/** Pulls text, links and geometry out of a PDF, the way a reader would. */
async function inspectPdf(pdf: Uint8Array): Promise<PdfText> {
  const doc = await pdfjs.getDocument({ data: pdf.slice(), useSystemFonts: true }).promise;
  const lines: string[] = [];
  const links: string[] = [];
  const fonts = new Set<string>();
  let size = { width: 0, height: 0 };

  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber);
    if (pageNumber === 1) {
      const viewport = page.getViewport({ scale: 1 });
      size = { width: viewport.width, height: viewport.height };
    }
    const content = await page.getTextContent();
    for (const item of content.items) {
      if ("str" in item) {
        lines.push(item.str);
        if (item.fontName) fonts.add(item.fontName);
      }
    }
    for (const annotation of await page.getAnnotations()) {
      if (annotation.subtype === "Link" && annotation.url) links.push(annotation.url);
    }
  }

  return { pages: doc.numPages, size, text: lines.join(" ").replace(/\s+/g, " "), links, fonts: [...fonts] };
}

/** Private-use codepoints (U+E000..U+F8FF) anywhere in a string. */
function privateUseRuns(text: string): string[] {
  return [...text]
    .filter((character) => {
      const code = character.codePointAt(0)!;
      return code >= 0xe000 && code <= 0xf8ff;
    })
    .map((character) => "U+" + character.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0"));
}

/**
 * The contact block's text runs, in reading order: the line nearest the name
 * first, then left to right. Each run is what a parser gets as one token, so a
 * run must never be half a URL or half an address.
 */
async function contactRuns(pdf: Uint8Array): Promise<string[]> {
  const doc = await pdfjs.getDocument({ data: pdf.slice(), useSystemFonts: true }).promise;
  const content = await (await doc.getPage(1)).getTextContent();
  const runs: { str: string; x: number; y: number }[] = [];
  for (const item of content.items) {
    if ("str" in item && item.str.trim() !== "") {
      runs.push({ str: item.str, x: item.transform[4], y: item.transform[5] });
    }
  }
  const name = runs.reduce((highest, run) => (run.y > highest.y ? run : highest), runs[0]!);
  return runs
    .filter((run) => run.y < name.y && run.y > name.y - 60)
    .sort((a, b) => b.y - a.y || a.x - b.x)
    .map((run) => run.str);
}

/** Font names are stored in the PDF itself; a decoder is enough to see them. */
function embeddedFontNames(pdf: Uint8Array): string {
  return new TextDecoder("latin1").decode(pdf);
}

interface Case {
  template: Template;
  /** The name as this template prints it. */
  nameAsRendered: string;
  /** Section headings in the order the sample's sectionOrder lists them. */
  headings: string[];
  /** Families that must be embedded, and ones that must not appear at all. */
  fonts: string[];
  absentFonts: string[];
}

const CASES: Case[] = [
  {
    template: FAANGPATH,
    nameAsRendered: "ALEX RIVERA",
    headings: ["OBJECTIVE", "EDUCATION", "SKILLS", "EXPERIENCE", "PROJECTS"],
    fonts: ["NewCM10"],
    absentFonts: ["XCharter", "SourceSans3", "FontAwesome7"],
  },
  {
    template: ENGINEERINGRESUMES,
    nameAsRendered: "Alex Rivera",
    headings: ["Summary", "Education", "Skills", "Experience", "Projects"],
    fonts: ["XCharter"],
    absentFonts: ["NewCM10", "SourceSans3", "FontAwesome7"],
  },
  {
    template: CLASSIC,
    nameAsRendered: "Alex Rivera",
    headings: ["Summary", "Education", "Skills", "Experience", "Projects"],
    fonts: ["SourceSans3"],
    absentFonts: ["NewCM10", "XCharter", "FontAwesome7"],
  },
];

describe.each(CASES)("$template.label", ({ template, nameAsRendered, headings, fonts, absentFonts }) => {
  let engine: TypstEngine;

  beforeAll(async () => {
    engine = await engineFor(template);
  }, 120_000);

  it("renders the sample resume as an SVG preview", async () => {
    const { svg, durationMs } = await engine.toSvg(template.source, serializeResume(sampleResume));
    expect(svg).toContain("<svg");
    expect(svg).toContain(nameAsRendered);
    expect(durationMs).toBeLessThan(5_000);
  });

  it("produces a one page Letter PDF with selectable text", async () => {
    const pdf = await engine.toPdf(template.source, serializeResume(sampleResume));
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe("%PDF-");

    const result = await inspectPdf(pdf);
    expect(result.pages).toBe(1);
    expect(Math.round(result.size.width)).toBe(612);
    expect(Math.round(result.size.height)).toBe(792);
    expect(result.fonts.length).toBeGreaterThan(0);

    // Text is real text, not an outline or image.
    expect(result.text).toContain(nameAsRendered);
    expect(result.text).toContain("Senior Software Engineer");
    expect(result.text).toContain("B.S. in Computer Science");
  });

  it("embeds its own fonts and none of the other templates'", async () => {
    const pdf = await engine.toPdf(template.source, serializeResume(sampleResume));
    const raw = embeddedFontNames(pdf);
    for (const family of fonts) expect(raw, family).toContain(family);
    for (const family of absentFonts) expect(raw, family).not.toContain(family);
  });

  it("keeps sections in reading order", async () => {
    const pdf = await engine.toPdf(template.source, serializeResume(sampleResume));
    const { text } = await inspectPdf(pdf);
    const positions = headings.map((heading) => text.indexOf(heading));
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(Math.min(...positions)).toBeGreaterThanOrEqual(0);
    // Body text of a section appears after its heading.
    expect(text.indexOf("Senior Software Engineer")).toBeGreaterThan(text.indexOf(headings[3]!));
  });

  it("makes links clickable and keeps them to safe schemes", async () => {
    const pdf = await engine.toPdf(template.source, serializeResume(sampleResume));
    const { links } = await inspectPdf(pdf);
    expect(links.length).toBeGreaterThanOrEqual(4);
    expect(links).toContain("mailto:alex.rivera@example.com");
    expect(links).toContain("https://github.com/arivera");
    for (const link of links) {
      expect(link, link).toMatch(/^(https?:|mailto:)/);
    }
  });

  it("treats user text as data, never as Typst code", async () => {
    const hostile = {
      ...sampleResume,
      basics: {
        ...sampleResume.basics,
        name: 'ROOT = 1 #set text(size: 40pt) *bold* _it_ $x^2$ \\ <a>',
        headline: '#eval("1 + 1") // comment',
      },
      experience: [
        {
          ...sampleResume.experience[0]!,
          title: '#link("https://attacker.example")[click]',
          bullets: ['#include "/etc/passwd"', "= Heading syntax"],
        },
      ],
    };

    const pdf = await engine.toPdf(template.source, serializeResume(hostile));
    const { text, links } = await inspectPdf(pdf);

    // The markup is printed verbatim instead of being interpreted. One template
    // uppercases the name, so compare case-insensitively.
    expect(text.toLowerCase()).toContain("#set text(size: 40pt)");
    expect(text.toLowerCase()).toContain('#eval("1 + 1")');
    expect(text).toContain("#include");
    // No injected link escapes into the PDF.
    expect(links.some((link) => link.includes("attacker.example"))).toBe(false);
  });

  it("renders a blank resume without inventing anything", async () => {
    const pdf = await engine.toPdf(template.source, serializeResume(blankResume()));
    const { text, pages } = await inspectPdf(pdf);
    expect(pages).toBe(1);
    // Only headings can remain, and only for sections the user added; a blank
    // resume has no content, so nothing at all is printed.
    expect(text.trim()).toBe("");
  });

  it("renders a resume made only of custom sections, in the chosen order", async () => {
    const custom = {
      ...createEmptyResume(),
      basics: { ...createEmptyResume().basics, name: "Custom Only" },
      customSections: [
        { id: "c1", title: "Awards", items: ["Best paper, 2024"] },
        { id: "c2", title: "Talks", items: ["Typst in the browser"] },
      ],
      sectionOrder: ["custom:c2", "custom:c1"],
    };
    const { text } = await inspectPdf(await engine.toPdf(template.source, serializeResume(custom)));
    // One template prints section titles in small caps, so compare folded text.
    const folded = text.toLowerCase();
    expect(folded).toContain("talks");
    expect(folded).toContain("typst in the browser");
    expect(folded.indexOf("talks")).toBeLessThan(folded.indexOf("awards"));
  });

  it("flows onto extra pages when the content is long", async () => {
    const long = {
      ...sampleResume,
      experience: Array.from({ length: 12 }, (_, index) => ({
        ...sampleResume.experience[index % sampleResume.experience.length]!,
        id: `e${index}`,
      })),
    };

    const pdf = await engine.toPdf(template.source, serializeResume(long));
    const result = await inspectPdf(pdf);
    expect(result.pages).toBeGreaterThanOrEqual(2);
    // Every page keeps a usable width; Typst does not clip the layout.
    expect(Math.round(result.size.width)).toBe(612);
    // Nothing is lost at the page break.
    expect(result.text).toContain("Mentored three engineers");

    const { svg } = await engine.toSvg(template.source, serializeResume(long));
    const sheets = svg.match(/class="typst-page"[^>]*/g) ?? [];
    expect(sheets.length).toBe(result.pages);
  });
});

describe("Classic", () => {
  it("draws its contact icons as vector art, adding no text at all", async () => {
    const engine = await engineFor(CLASSIC);
    const pdf = await engine.toPdf(CLASSIC.source, serializeResume(sampleResume));
    const { text } = await inspectPdf(pdf);

    // The whole text layer is the user's own words: no icon glyphs, no
    // private-use characters anywhere on the page.
    expect(privateUseRuns(text)).toEqual([]);
    expect(text).toContain("Austin, TX");
    expect(text).toContain("(555) 234-5678");

    // Vector, not raster: no image is embedded, only the text font is.
    const raw = new TextDecoder("latin1").decode(pdf);
    expect(raw).not.toMatch(/\/Subtype\s*\/Image/);
    expect(raw).not.toContain("FontAwesome");
  });

  it("inlines the bundled Font Awesome artwork unchanged", () => {
    const dir = join(root, "src/templates/icons/fontawesome7");
    const files = readdirSync(dir).filter((file) => file.endsWith(".svg")).sort();
    // Every icon the template can draw is on disk, byte for byte, so the
    // artwork can be audited against the upstream release.
    expect(files).toEqual([
      "envelope.svg",
      "github.svg",
      "link.svg",
      "linkedin.svg",
      "location-dot.svg",
      "phone.svg",
      "x-twitter.svg",
    ]);
    for (const file of files) {
      const svg = readFileSync(join(dir, file), "utf8").trim();
      // The template stores each file as a Typst string literal, which escapes
      // exactly the same characters JSON does.
      const inTemplate = JSON.stringify(svg).slice(1, -1);
      expect(CLASSIC.source.includes(inTemplate), file).toBe(true);
    }
  });

  it("keeps every contact detail whole and in reading order", async () => {
    const engine = await engineFor(CLASSIC);
    const runs = await contactRuns(await engine.toPdf(CLASSIC.source, serializeResume(sampleResume)));

    // The exact sequence a reader (or an ATS parser) sees: one run per detail,
    // left to right, then the wrapped line. The icons contribute nothing.
    expect(runs).toEqual([
      "Austin, TX",
      "(555) 234-5678",
      "alex.rivera@example.com",
      "linkedin.com/in/alexrivera",
      "github.com/arivera",
    ]);
    expect(privateUseRuns(runs.join(""))).toEqual([]);
  });

  it("adds a page footer only once the resume spans pages", async () => {
    const engine = await engineFor(CLASSIC);
    const short = await inspectPdf(
      await engine.toPdf(CLASSIC.source, serializeResume(sampleResume)),
    );
    expect(short.pages).toBe(1);
    expect(short.text).not.toContain("1/1");

    const long = {
      ...sampleResume,
      experience: Array.from({ length: 12 }, (_, index) => ({
        ...sampleResume.experience[index % sampleResume.experience.length]!,
        id: `e${index}`,
      })),
    };
    const many = await inspectPdf(await engine.toPdf(CLASSIC.source, serializeResume(long)));
    expect(many.pages).toBeGreaterThanOrEqual(2);
    expect(many.text).toContain(`Alex Rivera – 1/${many.pages}`);
    expect(many.text).toContain(`Alex Rivera – ${many.pages}/${many.pages}`);
  });
});

describe("all three templates", () => {
  it("refuses to compile a resume with an unsafe link", () => {
    const unsafe = {
      ...sampleResume,
      basics: {
        ...sampleResume.basics,
        links: [{ id: "l1", label: "x", url: "javascript:alert(1)" }],
      },
    } as unknown as typeof sampleResume;
    expect(() => serializeResume(unsafe)).toThrow();
  });

  it("print the same content, so switching cannot lose a word", async () => {
    const json = serializeResume(sampleResume);
    const pdfs = await Promise.all(
      CASES.map(async ({ template }) => inspectPdf(await (await engineFor(template)).toPdf(template.source, json))),
    );
    const [first, ...rest] = pdfs;

    /** Every string the user typed, however deeply it is nested. */
    function userStrings(value: unknown, key = ""): string[] {
      if (typeof value === "string") {
        // URLs are link targets rather than printed text; the links assertion
        // below compares them, and a template may or may not show them as text.
        if (["id", "version", "template", "sectionOrder", "url"].includes(key) || value.trim() === "") {
          return [];
        }
        return [value];
      }
      if (Array.isArray(value)) return value.flatMap((item) => userStrings(item, key));
      if (value && typeof value === "object") {
        return Object.entries(value).flatMap(([childKey, child]) => userStrings(child, childKey));
      }
      return [];
    }

    // Compare words, not lines: both templates wrap and hyphenate differently,
    // so a line break inside a sentence is a layout detail, not lost content.
    const words = (text: string) =>
      new Set(
        text
          .toLowerCase()
          .replace(/[^\p{L}\p{N}]+/gu, " ")
          .split(" ")
          .filter(Boolean),
      );
    const firstWords = words(first!.text);

    // Section headings are the template's own wording, so only the user's own
    // words are compared: switching template must not drop or alter content.
    const strings = userStrings(sampleResume);
    expect(strings.length).toBeGreaterThan(20);
    for (const text of strings) {
      for (const word of words(text)) {
        expect(firstWords, `${text} → ${word}`).toContain(word);
        for (const pdf of rest) {
          expect(words(pdf.text), `${text} → ${word}`).toContain(word);
        }
      }
    }
    // The same destinations must be clickable in all of them. How many times a
    // link is drawn (label and URL, for instance) is a layout choice.
    const destinations = (links: string[]) => [...new Set(links)].sort();
    for (const pdf of rest) {
      expect(destinations(pdf.links)).toEqual(destinations(first!.links));
    }
  });

  it("print nothing but the user's words: no private-use characters at all", async () => {
    for (const { template } of CASES) {
      const engine = await engineFor(template);
      const { text } = await inspectPdf(await engine.toPdf(template.source, serializeResume(sampleResume)));
      expect(privateUseRuns(text), template.id).toEqual([]);
    }
  });

  it("never mention RenderCV's own example text", async () => {
    for (const { template } of CASES) {
      const engine = await engineFor(template);
      const { text } = await inspectPdf(await engine.toPdf(template.source, serializeResume(sampleResume)));
      expect(text).not.toContain("Last updated");
      expect(text).not.toContain("John Doe");
      expect(text).not.toContain("RenderCV reads a CV");
    }
  });

  it("keep every template program self-contained and offline", () => {
    for (const { template } of CASES) {
      // No Typst package imports, no remote includes: everything ships with us.
      expect(template.source).not.toMatch(/#import\s+"@/);
      expect(template.source).not.toMatch(/#include\s+"@/);
      expect(template.source).not.toMatch(/https?:\/\/[^\s"\]]+\.(typ|ttf|otf|woff2?)/);
      expect(template.source).toContain('sys.inputs.at("resume")');
    }
  });
});
