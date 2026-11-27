/**
 * Template registry.
 *
 * A template is a fixed Typst program. It receives the resume as JSON (see
 * src/typst/compiler.ts), so adding a template never requires copying the
 * data model, and user text is never turned into Typst source.
 */
import faangpathSource from "./faangpath.typ?raw";

export interface TemplateCredit {
  /** Template name as published. */
  name: string;
  author: string;
  /** SPDX-ish identifier plus a link to the full text in licenses/. */
  license: string;
  sourceUrl: string;
  /** What we changed relative to the original. */
  changes: string;
}

export interface Template {
  id: string;
  /** Shown in the template picker. */
  label: string;
  credit: TemplateCredit;
  /** The Typst program. */
  source: string;
}

export const FAANGPATH: Template = {
  id: "faangpath",
  label: "FAANGPath Simple",
  credit: {
    name: "FAANGPath Simple Template",
    author: "FAANGPath (www.faangpath.com)",
    license: "CC BY 4.0",
    sourceUrl:
      "https://www.overleaf.com/latex/templates/faangpath-simple-template/npsfpdqnxmbc",
    changes:
      "Re-created as a Typst program driven by JSON input instead of LaTeX macros.",
  },
  source: faangpathSource,
};

export const templates: Template[] = [FAANGPATH];

export function getTemplate(id: string): Template {
  const found = templates.find((template) => template.id === id);
  if (!found) throw new Error(`Unknown template: ${id}`);
  return found;
}
