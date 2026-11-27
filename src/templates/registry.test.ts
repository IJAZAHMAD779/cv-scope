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
import { DEFAULT_TEMPLATE, ENGINEERINGRESUMES, FAANGPATH, getTemplate, isTemplateId, templates } from "./registry";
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
    expect(files(ENGINEERINGRESUMES).some((file) => files(FAANGPATH).includes(file))).toBe(false);
  });

  it("falls back to the default template instead of failing on an unknown id", () => {
    expect(getTemplate("engineeringresumes").id).toBe("engineeringresumes");
    expect(getTemplate("no-such-template").id).toBe(DEFAULT_TEMPLATE_ID);
    expect(isTemplateId("engineeringresumes")).toBe(true);
    expect(isTemplateId("no-such-template")).toBe(false);
  });

  it("keeps the two templates visibly different documents", () => {
    expect(FAANGPATH.source).not.toBe(ENGINEERINGRESUMES.source);
    // The new template is XCharter with a full-width rule under each heading.
    expect(ENGINEERINGRESUMES.source).toContain('font: "XCharter"');
    expect(ENGINEERINGRESUMES.source).toContain("0.5pt");
    expect(FAANGPATH.source).toContain("New Computer Modern");
  });
});
