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
import classicSource from "./classic.typ?raw";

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
    author: "a Typst port by FAANGPath (www.faangpath.com)",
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
  label: "Engineering Resumes",
  description: "XCharter type, bold headings with a full-width rule, right-aligned dates.",
  credit: {
    name: "Engineering Resumes",
    author:
      "a Typst re-creation inspired by RenderCV's engineeringresumes theme (Sina Atalay and contributors), itself after Sourabh Bajaj's Engineering Resumes",
    license: "MIT",
    sourceUrl: "https://github.com/rendercv/rendercv",
    changes:
      "Layout re-created as a Typst program for this app's data model; RenderCV's code, YAML and Typst package are not used, and its example text (top note, footer) is not reproduced. XCharter is bundled from the free Bitstream Charter release. This is not a copy of the Overleaf listing, which was never fetched.",
  },
  source: engineeringresumesSource,
  fonts: XCHARTER,
};

/** Source Sans 3, Adobe's humanist sans, and the Font Awesome 7 icon fonts. */
const SOURCE_SANS_3: readonly TemplateFont[] = [
  { file: "sourcesans3/SourceSans3-Regular.ttf", family: "Source Sans 3", license: "SIL OFL 1.1" },
  { file: "sourcesans3/SourceSans3-Bold.ttf", family: "Source Sans 3", license: "SIL OFL 1.1" },
  { file: "sourcesans3/SourceSans3-It.ttf", family: "Source Sans 3", license: "SIL OFL 1.1" },
];

/** Only the three styles the contact line draws glyphs from. */
const FONT_AWESOME: readonly TemplateFont[] = [
  {
    file: "fontawesome7/FontAwesome7Free-Solid-900.otf",
    family: "Font Awesome 7 Free Solid",
    license: "OFL 1.1",
  },
  {
    file: "fontawesome7/FontAwesome7Free-Regular-400.otf",
    family: "Font Awesome 7 Free",
    license: "OFL 1.1",
  },
  {
    file: "fontawesome7/FontAwesome7Brands-Regular-400.otf",
    family: "Font Awesome 7 Brands",
    license: "OFL 1.1",
  },
];

export const CLASSIC: Template = {
  id: "classic",
  label: "Classic",
  description: "Blue Source Sans 3 CV: contact icons, a rule beside each heading, grey footer.",
  credit: {
    name: "Classic",
    author:
      "a Typst re-creation inspired by RenderCV's classic theme (Sina Atalay and contributors)",
    license: "MIT",
    sourceUrl: "https://github.com/rendercv/rendercv",
    changes:
      "Layout re-created as a Typst program for this app's data model at commit 1d4b87b; RenderCV's code, YAML and Typst packages are not used. The \"last updated\" top note is not reproduced, the page footer appears only when the resume spans pages, and computed time spans are omitted because this app's dates are free text. Source Sans 3 and Font Awesome Free 7.3.1 are bundled and loaded only for this template; the icons are Font Awesome Free by Fonticons, Inc. (CC BY 4.0), the font files OFL 1.1.",
  },
  source: classicSource,
  fonts: [...SOURCE_SANS_3, ...FONT_AWESOME],
};

export const templates: readonly Template[] = [FAANGPATH, ENGINEERINGRESUMES, CLASSIC];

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
