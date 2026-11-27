/**
 * End-to-end tests for the Typst pipeline.
 *
 * These run the same engine code the browser uses, with the wasm modules and
 * fonts read from disk instead of fetched. The PDF assertions cover the things
 * a resume actually needs: real text (not an image), read order, clickable
 * links, and page size.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { createEngine, type TypstEngine } from "./engine";
import { FAANGPATH } from "../templates/registry";
import { serializeResume } from "../model/resume";
import { sampleResume } from "../model/sample";

const root = process.cwd();
const readBytes = (path: string) => new Uint8Array(readFileSync(join(root, path)));

const FONT_FILES = [
  "NewCM10-Regular.otf",
  "NewCM10-Bold.otf",
  "NewCM10-Italic.otf",
  "NewCM10-BoldItalic.otf",
];

let engine: TypstEngine;

beforeAll(async () => {
  engine = await createEngine({
    compilerWasm: async () =>
      readBytes("node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm"),
    rendererWasm: async () =>
      readBytes("node_modules/@myriaddreamin/typst-ts-renderer/pkg/typst_ts_renderer_bg.wasm"),
    fonts: async () => FONT_FILES.map((file) => readBytes(`public/fonts/${file}`)),
  });
}, 120_000);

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

describe("FAANGPath template", () => {
  it("renders the sample resume as an SVG preview", async () => {
    const { svg, durationMs } = await engine.toSvg(FAANGPATH.source, serializeResume(sampleResume));
    expect(svg).toContain("<svg");
    expect(svg).toContain("ALEX RIVERA");
    expect(durationMs).toBeLessThan(5_000);
  });

  it("produces a one page Letter PDF with selectable text", async () => {
    const pdf = await engine.toPdf(FAANGPATH.source, serializeResume(sampleResume));
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe("%PDF-");

    const result = await inspectPdf(pdf);
    expect(result.pages).toBe(1);
    expect(Math.round(result.size.width)).toBe(612);
    expect(Math.round(result.size.height)).toBe(792);
    expect(result.fonts.length).toBeGreaterThan(0);

    // Text is real text, not an outline or image.
    expect(result.text).toContain("ALEX RIVERA");
    expect(result.text).toContain("Senior Software Engineer");
    expect(result.text).toContain("B.S. in Computer Science");
  });

  it("keeps sections in reading order", async () => {
    const pdf = await engine.toPdf(FAANGPATH.source, serializeResume(sampleResume));
    const { text } = await inspectPdf(pdf);
    const headings = ["OBJECTIVE", "EDUCATION", "SKILLS", "EXPERIENCE", "PROJECTS"];
    const positions = headings.map((heading) => text.indexOf(heading));
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(Math.min(...positions)).toBeGreaterThanOrEqual(0);
    // Body text of a section appears after its heading.
    expect(text.indexOf("Senior Software Engineer")).toBeGreaterThan(text.indexOf("EXPERIENCE"));
  });

  it("makes links clickable and keeps them to safe schemes", async () => {
    const pdf = await engine.toPdf(FAANGPATH.source, serializeResume(sampleResume));
    const { links } = await inspectPdf(pdf);
    expect(links.length).toBeGreaterThanOrEqual(4);
    expect(links).toContain("mailto:alex.rivera@example.com");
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

    const pdf = await engine.toPdf(FAANGPATH.source, serializeResume(hostile));
    const { text, links } = await inspectPdf(pdf);

    // The markup is printed verbatim instead of being interpreted.
    // The name is uppercased by the template, so compare case-insensitively.
    expect(text.toLowerCase()).toContain("#set text(size: 40pt)");
    expect(text.toLowerCase()).toContain('#eval("1 + 1")');
    expect(text).toContain("#include");
    // No injected link escapes into the PDF.
    expect(links.some((link) => link.includes("attacker.example"))).toBe(false);
  });

  it("refuses to compile a resume with an unsafe link", async () => {
    const unsafe = {
      ...sampleResume,
      basics: {
        ...sampleResume.basics,
        links: [{ id: "l1", label: "x", url: "javascript:alert(1)" }],
      },
    } as unknown as typeof sampleResume;
    expect(() => serializeResume(unsafe)).toThrow();
  });
});

describe("multi-page output", () => {
  it("flows onto extra pages when the content is long", async () => {
    const long = {
      ...sampleResume,
      experience: Array.from({ length: 12 }, (_, index) => ({
        ...sampleResume.experience[index % sampleResume.experience.length]!,
        id: `e${index}`,
      })),
    };

    const pdf = await engine.toPdf(FAANGPATH.source, serializeResume(long));
    const result = await inspectPdf(pdf);
    expect(result.pages).toBeGreaterThanOrEqual(2);
    // Every page keeps a usable width; Typst does not clip the layout.
    expect(Math.round(result.size.width)).toBe(612);

    const { svg } = await engine.toSvg(FAANGPATH.source, serializeResume(long));
    const sheets = svg.match(/class="typst-page"[^>]*/g) ?? [];
    expect(sheets.length).toBe(result.pages);
  });
});
