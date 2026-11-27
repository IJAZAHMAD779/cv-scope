/**
 * Renders the block description from `blocks.ts` into a real Word document.
 *
 * The `docx` library is passed in rather than imported: it is a large module,
 * so `export.ts` loads it on demand and this file stays free of it at module
 * scope. That keeps the editor's first paint free of the DOCX code path.
 *
 * The output is deliberately plain: one column, no tables, no text boxes, no
 * images. Headings use Word's own Heading 1 style so the navigation pane and
 * outline work, bullets use a real numbering definition, and links are Word
 * hyperlinks with an external relationship.
 */
import type * as Docx from "docx";
import type { DocBlock, RunSpec } from "./blocks";

/** US Letter, 0.6in margins, in twentieths of a point (twips). */
const PAGE_WIDTH = 12_240;
const PAGE_HEIGHT = 15_840;
const MARGIN = 864;
/** Where dates are pushed to: the right edge of the text area. */
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

/** Font and sizes. Calibri ships with Word and LibreOffice substitutes it. */
const BODY_FONT = "Calibri";
const BODY_SIZE = 22; // half-points: 11pt
const NAME_SIZE = 30; // 15pt
const CONTACT_SIZE = 20; // 10pt
const HEADING_SIZE = 24; // 12pt

type DocxModule = typeof Docx;

function runsOf(docx: DocxModule, specs: RunSpec[], extra: Partial<Docx.IRunOptions> = {}): Docx.ParagraphChild[] {
  return specs.map((spec) => {
    const options: Docx.IRunOptions = {
      text: spec.text,
      bold: spec.bold,
      italics: spec.italic,
      ...extra,
    };
    if (spec.url === undefined) return new docx.TextRun(options);
    return new docx.ExternalHyperlink({
      link: spec.url,
      children: [new docx.TextRun({ ...options, style: "Hyperlink" })],
    });
  });
}

function row(docx: DocxModule, block: Extract<DocBlock, { kind: "row" }>): Docx.Paragraph {
  const children = runsOf(docx, block.left);
  if (block.right && block.right.length > 0) {
    // A real tab element, not a table: still one paragraph, still one column.
    children.push(new docx.TextRun({ children: [new docx.Tab()] }));
    children.push(...runsOf(docx, block.right));
  }
  return new docx.Paragraph({
    tabStops: [{ type: docx.TabStopType.RIGHT, position: CONTENT_WIDTH }],
    spacing: { before: 40 },
    children,
  });
}

function paragraphFor(docx: DocxModule, block: DocBlock): Docx.Paragraph {
  switch (block.kind) {
    case "name":
      return new docx.Paragraph({
        alignment: docx.AlignmentType.CENTER,
        spacing: { after: 40 },
        children: [new docx.TextRun({ text: block.text, bold: true, size: NAME_SIZE, font: BODY_FONT })],
      });
    case "contact":
      return new docx.Paragraph({
        alignment: docx.AlignmentType.CENTER,
        spacing: { after: 20 },
        children: runsOf(docx, block.runs, { size: CONTACT_SIZE }),
      });
    case "headline":
      return new docx.Paragraph({
        alignment: docx.AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [new docx.TextRun({ text: block.text, italics: true, size: BODY_SIZE })],
      });
    case "heading":
      return new docx.Paragraph({
        heading: docx.HeadingLevel.HEADING_1,
        children: [new docx.TextRun({ text: block.text })],
      });
    case "row":
      return row(docx, block);
    case "paragraph":
      return new docx.Paragraph({ spacing: { before: 40 }, children: runsOf(docx, block.runs) });
    case "bullets": {
      // One paragraph per item, each on Word's real bullet numbering.
      return new docx.Paragraph({
        bullet: { level: 0 },
        spacing: { before: 20 },
        children: runsOf(docx, block.items[0] ?? []),
      });
    }
    default:
      return new docx.Paragraph({ children: [] });
  }
}

/** Expands bullet blocks into one paragraph per item. */
function paragraphsFor(docx: DocxModule, block: DocBlock): Docx.Paragraph[] {
  if (block.kind === "bullets") {
    return block.items.map(
      (item) =>
        new docx.Paragraph({
          bullet: { level: 0 },
          spacing: { before: 20 },
          children: runsOf(docx, item),
        }),
    );
  }
  return [paragraphFor(docx, block)];
}

export interface DocumentMeta {
  /** Shown in Word's document properties. */
  title: string;
  creator?: string;
}

export function createResumeDocument(
  blocks: DocBlock[],
  docx: DocxModule,
  meta: DocumentMeta,
): Docx.Document {
  const children = blocks.flatMap((block) => paragraphsFor(docx, block));

  return new docx.Document({
    creator: meta.creator ?? "Resume Generator",
    lastModifiedBy: meta.creator ?? "Resume Generator",
    title: meta.title,
    description:
      "Resume generated in the browser. One column, real headings and bullets, and links limited to http, https and mailto.",
    styles: {
      default: {
        document: {
          run: { font: BODY_FONT, size: BODY_SIZE },
        },
        // Word's built-in Heading 1, restyled: bold, black, with an outline
        // level so it appears in the navigation pane.
        heading1: {
          run: { bold: true, size: HEADING_SIZE, color: "000000", font: BODY_FONT },
          paragraph: { spacing: { before: 240, after: 80 }, outlineLevel: 0, keepNext: true },
        },
      },
      characterStyles: [
        {
          id: "Hyperlink",
          name: "Hyperlink",
          run: { color: "0563C1", underline: { type: docx.UnderlineType.SINGLE } },
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: PAGE_WIDTH, height: PAGE_HEIGHT },
            margin: { top: MARGIN, right: MARGIN, bottom: MARGIN, left: MARGIN },
          },
        },
        children,
      },
    ],
  });
}
