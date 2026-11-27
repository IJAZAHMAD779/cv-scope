/**
 * The template registry is the one place that knows which templates exist, what
 * they are licensed under and which font files they need. These checks keep
 * that metadata honest and keep every declared font actually present in
 * `public/fonts/`, so a template can never ship with a font that silently falls
 * back to another family.
 */
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CLASSIC, DEFAULT_TEMPLATE, ENGINEERINGRESUMES, FAANGPATH, getTemplate, isTemplateId, templates } from "./registry";
import { DEFAULT_TEMPLATE_ID, TEMPLATE_IDS } from "../model/resume";

describe("template registry", () => {
  it("lists exactly the templates the data model allows", () => {
    expect(templates.map((template) => template.id)).toEqual([...TEMPLATE_IDS]);
    expect(DEFAULT_TEMPLATE.id).toBe(DEFAULT_TEMPLATE_ID);
    expect(templates[0]?.id).toBe(DEFAULT_TEMPLATE_ID);
  });

  it("gives every template a label, description, credit and licence", () => {
    for (const template of templates) {
      expect(template.label.trim(), template.id).not.toBe("");
      expect(template.description.trim(), template.id).not.toBe("");
      expect(template.credit.name.trim(), template.id).not.toBe("");
      expect(template.credit.author.trim(), template.id).not.toBe("");
      expect(template.credit.license.trim(), template.id).not.toBe("");
      expect(template.credit.sourceUrl, template.id).toMatch(/^https:\/\//);
      expect(template.credit.changes.trim(), template.id).not.toBe("");
      expect(template.source.length, template.id).toBeGreaterThan(500);
    }
  });

  it("points every declared font at a real file that is served by the app", () => {
    for (const template of templates) {
      expect(template.fonts.length, template.id).toBeGreaterThan(0);
      for (const font of template.fonts) {
        const path = join(process.cwd(), "public", "fonts", font.file);
        expect(existsSync(path), `${template.id}: ${font.file}`).toBe(true);
        expect(font.family.trim(), font.file).not.toBe("");
        expect(font.license.trim(), font.file).not.toBe("");
        // Real font files are never empty or a Git LFS pointer.
        expect(statSync(path).size, font.file).toBeGreaterThan(40_000);
      }
    }
  });

  it("uses a different font set per template, so fonts can load lazily", () => {
    const files = (template: typeof FAANGPATH) => template.fonts.map((font) => font.file);
    const sets = templates.map(files);
    for (let a = 0; a < sets.length; a += 1) {
      for (let b = a + 1; b < sets.length; b += 1) {
        const shared = sets[a]!.filter((file) => sets[b]!.includes(file));
        expect(shared, `${templates[a]!.id} / ${templates[b]!.id}`).toEqual([]);
      }
    }
    // Classic needs both the text face and the icon fonts it draws with.
    expect(files(CLASSIC).some((file) => file.startsWith("sourcesans3/"))).toBe(true);
    expect(files(CLASSIC).some((file) => file.startsWith("fontawesome7/"))).toBe(true);
  });

  it("falls back to the default template instead of failing on an unknown id", () => {
    expect(getTemplate("engineeringresumes").id).toBe("engineeringresumes");
    expect(getTemplate("classic").id).toBe("classic");
    expect(getTemplate("no-such-template").id).toBe(DEFAULT_TEMPLATE_ID);
    expect(isTemplateId("engineeringresumes")).toBe(true);
    expect(isTemplateId("classic")).toBe(true);
    expect(isTemplateId("no-such-template")).toBe(false);
  });

  it("keeps the templates visibly different documents", () => {
    const sources = templates.map((template) => template.source);
    expect(new Set(sources).size).toBe(templates.length);
    // Engineering Resumes is XCharter, academic and black.
    expect(ENGINEERINGRESUMES.source).toContain('font: "XCharter"');
    expect(ENGINEERINGRESUMES.source).toContain("0.5pt");
    // Classic is Source Sans 3 with blue accents, icons and a partial rule.
    expect(CLASSIC.source).toContain('font: "Source Sans 3"');
    expect(CLASSIC.source).toContain("Font Awesome 7");
    expect(CLASSIC.source).toContain("004F90");
    // FAANGPath Simple is New Computer Modern, all small caps.
    expect(FAANGPATH.source).toContain("New Computer Modern");
  });
});
