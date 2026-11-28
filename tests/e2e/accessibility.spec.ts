import { expect, test, type Page } from "@playwright/test";
import { textContrast } from "../unit/colour";
import { downloadFile, waitForPreview, waitForStoredDraft } from "./support";

/**
 * Accessibility checks that do not need a browser-only rule engine.
 *
 * `axe-core` is not a dependency of this project, so these specs assert the
 * things that can be checked exactly: every control has an accessible name,
 * keyboard order is sane, focus lands somewhere sensible after the list or a
 * confirmation changes, status text is announced, and text/background colour
 * pairs reach WCAG AA. The colour maths lives in `tests/unit/colour.ts` and is
 * unit tested there.
 *
 * What this file cannot do is listed in the README under "Manual accessibility
 * checks": how a screen reader actually speaks the page, zoom and reflow,
 * reduced motion, high-contrast mode, and real phones.
 */

const AA_NORMAL_TEXT = 4.5;
const AA_LARGE_TEXT = 3;

interface TextSample {
  label: string;
  text: string;
  colour: string;
  backgrounds: string[];
  fontSize: number;
  bold: boolean;
}

/** Every element that paints its own text, with the colours that decide its contrast. */
async function collectTextSamples(page: Page): Promise<TextSample[]> {
  return page.evaluate(() => {
    const samples: {
      label: string;
      text: string;
      colour: string;
      backgrounds: string[];
      fontSize: number;
      bold: boolean;
    }[] = [];

    const describe = (element: Element): string => {
      const id = element.id ? `#${element.id}` : "";
      const classes = typeof element.className === "string" ? element.className.trim().split(/\s+/)[0] : "";
      return `${element.tagName.toLowerCase()}${id}${classes ? `.${classes}` : ""}`;
    };

    for (const element of document.querySelectorAll<HTMLElement>("body *")) {
      // The preview is a Typst SVG of the printed page, not UI text, and
      // disabled controls are exempt from WCAG contrast.
      if (element.closest(".resume-preview")) continue;
      if (element.closest("[disabled]")) continue;
      if (element.closest("script, style, noscript, svg, option, head, textarea[hidden]")) continue;

      const ownText = [...element.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? "")
        .join("")
        .trim();
      if (!ownText) continue;

      const style = getComputedStyle(element);
      if (style.visibility === "hidden" || style.display === "none") continue;
      if (element.getClientRects().length === 0) continue;
      if (Number.parseFloat(style.opacity) < 0.5) continue;

      const backgrounds: string[] = [];
      for (let node: Element | null = element; node; node = node.parentElement) {
        backgrounds.push(getComputedStyle(node).backgroundColor);
      }

      samples.push({
        label: describe(element),
        text: ownText.slice(0, 48),
        colour: style.color,
        backgrounds,
        fontSize: Number.parseFloat(style.fontSize),
        bold: Number(style.fontWeight) >= 700,
      });
    }

    return samples;
  });
}

test.describe("names and roles", () => {
  test("every field and control has an accessible name", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);

    // Break one field on purpose so the invalid-field linkage is part of the scan.
    await page.locator("#link-0-url").fill("javascript:alert(1)");
    await expect(page.locator("#link-0-url-error")).toBeVisible();

    const problems = await page.evaluate(() => {
      const issues: string[] = [];

      const nameOf = (element: Element): string => {
        const ariaLabel = element.getAttribute("aria-label");
        if (ariaLabel?.trim()) return ariaLabel.trim();

        const labelledBy = element.getAttribute("aria-labelledby");
        if (labelledBy) {
          const text = labelledBy
            .split(/\s+/)
            .map((id) => document.getElementById(id)?.textContent ?? "")
            .join(" ")
            .trim();
          if (text) return text;
        }

        const id = element.getAttribute("id");
        if (id) {
          const label = document.querySelector(`label[for="${CSS.escape(id)}"]`);
          if (label) return (label.textContent ?? "").trim();
        }

        const wrapping = element.closest("label, legend");
        return (wrapping?.textContent ?? "").trim();
      };

      for (const field of document.querySelectorAll("input:not([type=hidden]), textarea, select")) {
        if (!nameOf(field)) issues.push(`field ${field.tagName.toLowerCase()}#${field.id || "(no id)"} has no name`);
        if (field.getAttribute("aria-invalid") === "true") {
          const describedBy = field.getAttribute("aria-describedby");
          if (!describedBy) issues.push(`invalid field #${field.id} is not linked to a message`);
          else if (!describedBy.split(/\s+/).every((id) => document.getElementById(id))) {
            issues.push(`invalid field #${field.id} points at a missing message`);
          }
        }
      }

      for (const control of document.querySelectorAll("button, a[href]")) {
        // Links inside the preview are Typst's own SVG annotations: they wrap
        // glyph outlines, so they have no text an accessible name could come from.
        if (control.closest(".resume-preview")) continue;
        const text = (control.getAttribute("aria-label") ?? control.textContent ?? "").trim();
        if (!text) issues.push(`control <${control.tagName.toLowerCase()}>${control.className} has no name`);
      }

      return issues;
    });

    expect(problems).toEqual([]);
  });

  test("the template picker is a labelled radio group", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);

    const fieldset = page.locator("fieldset");
    await expect(fieldset).toHaveCount(1);
    expect(await fieldset.evaluate((element) => element.querySelector("legend")?.textContent?.trim())).toBe(
      "PDF template",
    );
    await expect(page.getByRole("radio")).toHaveCount(3);
    for (const name of [/FAANGPath/, /Engineering Resumes/, /Classic/]) {
      await expect(page.getByRole("radio", { name })).toHaveCount(1);
    }
  });

  test("the preview is a named region and the page has one h1", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);

    await expect(page.getByRole("region", { name: "Resume preview" })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  });
});

test.describe("keyboard", () => {
  test("tabs move through the form in document order and never leave it", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);

    // No positive tabindex anywhere: the tab order is the document order.
    await expect(page.locator('[tabindex]:not([tabindex="0"]):not([tabindex="-1"])')).toHaveCount(0);

    await page.getByLabel("Full name").focus();
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus")).toHaveAttribute("id", "basics-headline");

    // Every following stop must be a control with a name, ten times over.
    for (let step = 0; step < 10; step += 1) {
      const name = await page.evaluate(() => {
        const element = document.activeElement;
        if (!element || element === document.body) return "";
        return (
          element.getAttribute("aria-label") ??
          (element as HTMLInputElement).labels?.[0]?.textContent ??
          element.textContent ??
          ""
        ).trim();
      });
      expect(name.length, `tab stop ${step} has no accessible name`).toBeGreaterThan(0);
      await page.keyboard.press("Tab");
    }
  });

  test("focus is visible on the first field", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);

    const field = page.getByLabel("Full name");
    await field.focus();

    const ring = await field.evaluate((element) => {
      const style = getComputedStyle(element);
      let colour = style.getPropertyValue("--tw-ring-color").trim();
      const alias = colour.match(/^var\(\s*(--[\w-]+)\s*\)$/);
      if (alias?.[1]) colour = getComputedStyle(element).getPropertyValue(alias[1]).trim();
      return {
        boxShadow: style.boxShadow,
        outlineStyle: style.outlineStyle,
        colour,
        background: style.backgroundColor,
      };
    });

    // A ring or an outline has to be painted at all …
    const painted = ring.boxShadow !== "none" || ring.outlineStyle !== "none";
    expect(painted, "focused field has no visible indicator").toBe(true);
    // … and it has to be distinguishable from the field behind it (WCAG 1.4.11).
    expect(ring.colour, "no focus ring colour found").not.toBe("");
    const result = textContrast(ring.colour, [ring.background]);
    expect(result.ratio ?? 0, `focus ring ${ring.colour} on ${ring.background}`).toBeGreaterThanOrEqual(3);
  });
});

test.describe("focus after the list changes", () => {
  test("adding and deleting entries keeps focus in the list", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);

    const entryTitles = page.locator('[id^="experience."][id$="-title"]');
    const before = await entryTitles.count();
    expect(before).toBeGreaterThan(0);

    await page.getByRole("button", { name: "+ Add experience" }).click();
    await expect(entryTitles).toHaveCount(before + 1);
    await expect(page.locator(":focus")).toHaveAttribute("id", `experience.${before}-title`);

    // Deleting the first entry moves focus to the delete button that took its place.
    await page.locator('[id="experience.0-delete"]').click();
    await expect(entryTitles).toHaveCount(before);
    await expect(page.locator(":focus")).toHaveAttribute("id", "experience.0-delete");
    await expect(page.getByRole("status").filter({ hasText: "Deleted experience entry" })).toHaveCount(1);

    // Deleting the last entry leaves focus on the add button.
    for (let remaining = before; remaining > 0; remaining -= 1) {
      await page.locator('[id="experience.0-delete"]').click();
    }
    await expect(entryTitles).toHaveCount(0);
    await expect(page.locator(":focus")).toHaveAttribute("id", "experience-add");
  });

  test("projects, skill groups and links behave the same way", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);

    const projects = page.locator('[id^="projects."][id$="-name"]');
    const projectCount = await projects.count();
    await page.getByRole("button", { name: "+ Add project" }).click();
    await expect(page.locator(":focus")).toHaveAttribute("id", `projects.${projectCount}-name`);
    await page.locator('[id="projects.0-delete"]').click();
    await expect(page.locator(":focus")).toHaveAttribute("id", "projects.0-delete");

    const groups = page.locator('[id^="skills."][id$="-label"]');
    const groupCount = await groups.count();
    await page.getByRole("button", { name: "+ Add group" }).click();
    await expect(page.locator(":focus")).toHaveAttribute("id", `skills.${groupCount}-label`);
    await page.locator('[id="skills.0-delete"]').click();
    await expect(page.locator(":focus")).toHaveAttribute("id", "skills.0-delete");

    const links = page.locator('[id^="link-"][id$="-label"]');
    const linkCount = await links.count();
    await page.getByRole("button", { name: "+ Add link" }).click();
    await expect(page.locator(":focus")).toHaveAttribute("id", `link-${linkCount}-label`);
    await page.locator('[id="link-0-remove"]').click();
    await expect(page.locator(":focus")).toHaveAttribute("id", "link-0-remove");
  });

  test("a new custom section is ready to type into", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);

    const titles = page.locator('[id^="customSections."][id$="-title"]');
    const before = await titles.count();
    await page.getByRole("button", { name: "+ Add custom section" }).click();
    await expect(titles).toHaveCount(before + 1);
    await expect(page.locator(":focus")).toHaveAttribute("id", `customSections.${before}-title`);
  });
});

test.describe("confirmations", () => {
  test("confirmation panels focus the safe choice and Escape returns focus", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);

    // Clear: Cancel has focus, Escape closes and focus goes back to the trigger.
    await page.locator("#clear-trigger").click();
    const clearPanel = page.getByRole("group", { name: "Confirm clear" });
    await expect(clearPanel).toBeVisible();
    await expect(page.locator(":focus")).toHaveAttribute("id", "cancel-clear");
    await page.keyboard.press("Escape");
    await expect(clearPanel).toHaveCount(0);
    await expect(page.locator(":focus")).toHaveAttribute("id", "clear-trigger");
    // Nothing was deleted by pressing Escape.
    await expect(page.getByLabel("Full name")).toHaveValue("Alex Rivera");

    // Restore: the same, driven by a real backup file.
    const backup = await downloadFile(page, page.getByRole("button", { name: "Download JSON backup" }));
    await page.setInputFiles('input[type="file"]', {
      name: "resume-backup.json",
      mimeType: "application/json",
      buffer: backup,
    });
    const restorePanel = page.getByRole("group", { name: "Confirm restore" });
    await expect(restorePanel).toBeVisible();
    await expect(page.locator(":focus")).toHaveAttribute("id", "cancel-restore");
    await page.keyboard.press("Escape");
    await expect(restorePanel).toHaveCount(0);
    await expect(page.locator(":focus")).toHaveAttribute("id", "restore-trigger");
  });

  test("a bad backup file is announced and changes nothing", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);

    await page.getByLabel("Full name").fill("Kept Through Bad Import");
    await waitForStoredDraft(page, "Kept Through Bad Import");

    await page.setInputFiles('input[type="file"]', {
      name: "broken.json",
      mimeType: "application/json",
      buffer: Buffer.from("{ this is not json"),
    });

    const error = page.getByTestId("import-error");
    await expect(error).toBeVisible();
    await expect(error).toHaveAttribute("role", "alert");
    await expect(error).toContainText("broken.json");
    await expect(error).toContainText("Your current resume is unchanged");
    await expect(page.getByLabel("Full name")).toHaveValue("Kept Through Bad Import");
    await expect(page.getByRole("group", { name: "Confirm restore" })).toHaveCount(0);
  });
});

test.describe("announcements", () => {
  test("status changes are polite live regions and errors are alerts", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);

    const previewStatus = page.getByTestId("preview-status");
    await expect(previewStatus).toHaveAttribute("aria-live", "polite");
    await expect(previewStatus).toHaveText(/\d+ pages?/);
    await expect(page.getByTestId("save-status")).toHaveText("Saved");

    // An invalid field is marked, described, and summarised for screen readers.
    const url = page.locator("#link-0-url");
    await url.fill("javascript:alert(1)");
    await expect(url).toHaveAttribute("aria-invalid", "true");
    await expect(url).toHaveAttribute("aria-describedby", "link-0-url-error");
    await expect(page.locator("#link-0-url-error")).toHaveText("Only http, https and mailto links are allowed.");
    await expect(page.getByTestId("preview-alert")).toBeVisible();
    await expect(page.getByTestId("preview-alert")).toHaveAttribute("role", "alert");
    await expect(page.getByTestId("preview-status")).toHaveText("Preview paused — a field needs attention.");

    // The privacy note is real text in the page, not a tooltip.
    await expect(page.getByTestId("privacy-note")).toContainText("local storage");
    await expect(page.getByTestId("privacy-note")).toContainText("this device only");
  });
});

test.describe("contrast", () => {
  test("all visible text meets WCAG AA", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);

    const samples = await collectTextSamples(page);
    expect(samples.length, "the audit should see the whole editor").toBeGreaterThan(40);

    const failures: string[] = [];
    for (const sample of samples) {
      const result = textContrast(sample.colour, sample.backgrounds);
      expect(result.unparsed, `${sample.label} uses a colour the checker cannot read`).toEqual([]);

      const required =
        sample.fontSize >= 24 || (sample.bold && sample.fontSize >= 18.66) ? AA_LARGE_TEXT : AA_NORMAL_TEXT;
      const ratio = result.ratio ?? 0;
      if (ratio < required) {
        failures.push(
          `${sample.label} "${sample.text}" is ${ratio.toFixed(2)}:1 (needs ${required}:1) — ${sample.colour} on ${sample.backgrounds[0] ?? "?"}`,
        );
      }
    }

    expect(failures).toEqual([]);
  });
});
