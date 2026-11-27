/**
 * Template registry.
 *
 * A template is a fixed Typst program. It receives the resume as JSON (see
 * src/typst/compiler.ts), so adding a template never requires copying the
 * data model, and user text is never turned into Typst source.
 *
 * Each template also lists the fonts it needs. Those files live in
 * `public/fonts/`, are served from our own origin and are only downloaded when
 * that template is selected — the app never asks a CDN or a font service for
 * anything (see docs/templates.md).
 */
import type { TemplateId } from "../model/resume";
import faangpathSource from "./faangpath.typ?raw";
import engineeringresumesSource from "./engineeringresumes.typ?raw";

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

/** A font file shipped with the app, plus what it is and how it is licensed. */
export interface TemplateFont {
  /** Path inside `public/fonts/`. */
  file: string;
  family: string;
  /** Short licence name; the full text lives in licenses/. */
  license: string;
}

export interface Template {
  id: TemplateId;
  /** Shown in the template picker. */
  label: string;
  /** One line under the label, describing the look. */
  description: string;
  credit: TemplateCredit;
  /** The Typst program. */
  source: string;
  /** Downloaded for this template only, on first use. */
  fonts: readonly TemplateFont[];
}

/** New Computer Modern, the Computer Modern design the LaTeX original uses. */
const NEW_COMPUTER_MODERN: readonly TemplateFont[] = [
  { file: "NewCM10-Regular.otf", family: "New Computer Modern", license: "GUST Font License" },
  { file: "NewCM10-Bold.otf", family: "New Computer Modern", license: "GUST Font License" },
  { file: "NewCM10-Italic.otf", family: "New Computer Modern", license: "GUST Font License" },
  { file: "NewCM10-BoldItalic.otf", family: "New Computer Modern", license: "GUST Font License" },
];

/** XCharter, Michael Sharpe's extended Bitstream Charter. */
const XCHARTER: readonly TemplateFont[] = [
  { file: "xcharter/XCharter-Roman.ttf", family: "XCharter", license: "Bitstream Charter free licence" },
  { file: "xcharter/XCharter-Bold.ttf", family: "XCharter", license: "Bitstream Charter free licence" },
  { file: "xcharter/XCharter-Italic.ttf", family: "XCharter", license: "Bitstream Charter free licence" },
];

export const FAANGPATH: Template = {
  id: "faangpath",
  label: "FAANGPath Simple",
  description: "Single-column serif CV: name in small caps, rule under each heading.",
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
  fonts: NEW_COMPUTER_MODERN,
};

export const ENGINEERINGRESUMES: Template = {
  id: "engineeringresumes",
  label: "RenderCV Engineering Resumes",
  description: "XCharter type, bold headings with a full-width rule, right-aligned dates.",
  credit: {
    name: "RenderCV Engineering Resumes",
    author: "Sina Atalay and individual contributors (RenderCV), after Sourabh Bajaj's Engineering Resumes",
    license: "MIT",
    sourceUrl: "https://github.com/rendercv/rendercv",
    changes:
      "Layout re-created as a Typst program for this app's data model; RenderCV's code, YAML and Typst package are not used, and its example text (top note, footer) is not reproduced. XCharter is bundled from the free Bitstream Charter release.",
  },
  source: engineeringresumesSource,
  fonts: XCHARTER,
};

export const templates: readonly Template[] = [FAANGPATH, ENGINEERINGRESUMES];

/** The default template, first in the picker and the fallback for old data. */
export const DEFAULT_TEMPLATE: Template = FAANGPATH;

/** Looks a template up, falling back to the default for unknown ids. */
export function getTemplate(id: string): Template {
  return templates.find((template) => template.id === id) ?? DEFAULT_TEMPLATE;
}

/** True when `id` names a template this build can render. */
export function isTemplateId(id: string): id is TemplateId {
  return templates.some((template) => template.id === id);
}
