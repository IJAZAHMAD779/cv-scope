import { expect, test, type Page } from "@playwright/test";
import { unzipSync } from "fflate";

/**
 * The main flow, end to end with the real compiler.
 *
 * Two rules for these specs:
 *  - locators must resolve to exactly one element (Playwright's strict mode is
 *    unforgiving, and `getByText("Saved")` matches every ancestor too), so
 *    status text and notices are addressed through `data-testid` hooks;
 *  - the preview is an <svg> produced by Typst, so assertions read its text
 *    content rather than looking at pixels.
 */

/**
 * Waits until Typst has rendered the first preview.
 *
 * If the engine fails instead, the test fails immediately with the message the
 * app shows, rather than after two minutes of silence.
 */
async function waitForPreview(page: Page) {
  const outcome = await Promise.race([
    page
      .locator(".resume-preview svg")
      .first()
      .waitFor({ state: "visible", timeout: 150_000 })
      .then(() => "rendered" as const),
    page
      .getByTestId("preview-error")
      .waitFor({ state: "visible", timeout: 150_000 })
      .then(() => "failed" as const),
  ]);

  if (outcome === "failed") {
    throw new Error(`The preview never rendered: ${await page.getByTestId("preview-error").innerText()}`);
  }
}

/**
 * Text currently shown in the resume preview.
 *
 * The SVG carries an inline <style> block, so `textContent` of the whole
 * element starts with CSS. Cloning and dropping the styles keeps only the
 * resume text, which makes assertions about order meaningful.
 */
async function previewText(page: Page): Promise<string> {
  return page.evaluate(() => {
    const svg = document.querySelector(".resume-preview svg");
    if (!svg) return "";
    const clone = svg.cloneNode(true) as Element;
    clone.querySelectorAll("style").forEach((node) => node.remove());
    return clone.textContent ?? "";
  });
}

/** Reads the stored draft, so tests can assert on the data rather than pixels. */
async function storedResume(page: Page): Promise<Record<string, unknown>> {
  const raw = await page.evaluate(() => localStorage.getItem("resume-generator/draft") ?? "");
  const parsed = JSON.parse(raw || "{}") as { resume?: Record<string, unknown> };
  return parsed.resume ?? {};
}

/** Waits until the draft has been written to localStorage. */
async function waitForStoredDraft(page: Page, needle: string) {
  await expect
    .poll(
      () => page.evaluate(() => localStorage.getItem("resume-generator/draft") ?? ""),
      { timeout: 20_000, message: `the stored draft should contain ${needle}` },
    )
    .toContain(needle);
}

async function waitForPreviewText(page: Page, needle: string) {
  await expect
    .poll(async () => previewText(page), { timeout: 30_000, message: `preview should contain ${needle}` })
    .toContain(needle);
}

test.describe("resume editor", () => {
  test("renders the sample resume and updates the preview while typing", async ({ page }) => {
    await page.goto("/");
    await waitForPreview(page);
    await waitForPreviewText(page, "ALEX RIVERA");

    await page.getByLabel("Full name").fill("Grace Hopper");
    await waitForPreviewText(page, "GRACE HOPPER");

    await expect(page.getByRole("button", { name: "Download PDF" })).toBeEnabled();
    await expect(page.getByTestId("save-status")).toHaveText("Saved");
  });

  test("labels the sample data and starts from blank", async ({ page }) => {
    await page.goto("/");
    await waitForPreview(page);

    await expect(page.getByTestId("sample-badge")).toBeVisible();
    await expect(page.getByTestId("sample-banner")).toBeVisible();

    await page.getByRole("button", { name: "Start blank" }).click();

    await expect(page.getByLabel("Full name")).toHaveValue("");
    await expect(page.getByTestId("sample-badge")).toHaveCount(0);
    await expect(page.getByTestId("sample-banner")).toHaveCount(0);

    // The blank start survives a reload instead of bringing the sample back.
    await waitForStoredDraft(page, '"name": ""');
    await page.reload();
    await expect(page.getByLabel("Full name")).toHaveValue("");
  });

  test("keeps the draft after a reload", async ({ page }) => {
    await page.goto("/");
    await waitForPreview(page);

    await page.getByLabel("Full name").fill("Ada Lovelace");
    await waitForStoredDraft(page, "Ada Lovelace");

    await page.reload();
    await expect(page.getByLabel("Full name")).toHaveValue("Ada Lovelace");
    await waitForPreview(page);
    await waitForPreviewText(page, "ADA LOVELACE");
  });

  test("adds, reorders and deletes entries and sections", async ({ page }) => {
    await page.goto("/");
    await waitForPreview(page);

    // Add a second experience entry (the sample has two).
    await page.getByRole("button", { name: "+ Add experience" }).click();
    const roles = page.getByLabel("Role");
    await expect(roles).toHaveCount(3);
    await roles.last().fill("Staff Engineer");
    await waitForPreviewText(page, "Staff Engineer");

    // Move it up one place. The order is asserted on the stored data: the SVG
    // does not promise that document order equals visual order, and the
    // renderer's ordering is covered by the engine tests.
    await page.getByRole("button", { name: "Move experience 3 up" }).click();
    await expect
      .poll(
        async () => {
          const experience = (await storedResume(page)).experience as { title: string }[] | undefined;
          return (experience ?? []).map((entry) => entry.title).join("|");
        },
        { timeout: 20_000 },
      )
      .toBe("Senior Software Engineer|Staff Engineer|Software Engineer");

    // Reorder a whole section: Education above Summary.
    await page.getByRole("button", { name: "Move section Education up" }).click();
    await expect
      .poll(
        async () => {
          const order = ((await storedResume(page)).sectionOrder ?? []) as string[];
          return order.indexOf("education") < order.indexOf("summary");
        },
        { timeout: 20_000 },
      )
      .toBe(true);

    // Add a custom section, then delete it. The card is addressed by a stable
    // hook: its heading is the field this test edits, so matching on it would
    // stop resolving as soon as the title is renamed.
    await page.getByRole("button", { name: "+ Add custom section" }).click();
    const card = page.getByTestId("custom-section").last();
    await expect(card).toBeVisible();
    await card.getByLabel("Section title").fill("Publications");
    await card.getByLabel("Entries").fill("Paper on compilers");
    await waitForPreviewText(page, "PUBLICATIONS");
    await waitForPreviewText(page, "Paper on compilers");

    await card.getByRole("button", { name: "Delete section" }).click();
    await expect.poll(async () => previewText(page), { timeout: 30_000 }).not.toContain("PUBLICATIONS");
  });

  test("downloads a PDF with selectable text", async ({ page }) => {
    await page.goto("/");
    await waitForPreview(page);

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PDF" }).click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toMatch(/\.pdf$/);
    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(chunk as Buffer);
    const pdf = Buffer.concat(chunks);

    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.byteLength).toBeGreaterThan(20_000);
  });

  test("downloads a DOCX built from the latest edits", async ({ page }) => {
    await page.goto("/");
    await waitForPreview(page);

    // Edit the name and export straight away: the debounced preview has not
    // necessarily recompiled, but the file must still hold the new name.
    await page.getByLabel("Full name").fill("Docx Download");

    const downloadPromise = page.waitForEvent("download");
    await page.getByTestId("download-docx").click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toBe("docx-download.docx");
    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(chunk as Buffer);
    const file = Buffer.concat(chunks);

    // A .docx is a zip, so it must start with "PK".
    expect(file.subarray(0, 2).toString()).toBe("PK");
    expect(file.byteLength).toBeGreaterThan(5_000);

    const zip = unzipSync(new Uint8Array(file));
    const decode = (name: string) => new TextDecoder().decode(zip[name]);
    const documentXml = decode("word/document.xml");

    expect(documentXml).toContain("DOCX DOWNLOAD");
    expect(documentXml).not.toContain("ALEX RIVERA");
    // Real structure, not styled text: a Heading 1 per section and a real list.
    expect(documentXml).toContain('<w:pStyle w:val="Heading1"/>');
    expect(documentXml).toContain("<w:numPr>");
    expect(decode("word/numbering.xml")).toContain('<w:numFmt w:val="bullet"/>');
    // Links are relationships, not decoration.
    expect(decode("word/_rels/document.xml.rels")).toContain("https://linkedin.com/in/alexrivera");
  });

  test("warns about an invalid link and keeps the last preview", async ({ page }) => {
    await page.goto("/");
    await waitForPreview(page);
    const before = await previewText(page);

    const url = page.getByLabel("URL").first();
    await url.fill("javascript:alert(1)");

    await expect(page.getByTestId("preview-status")).toContainText("Preview paused");
    await expect(page.getByTestId("preview-alert")).toContainText("http, https and mailto");
    // The good render is still on screen.
    expect(await previewText(page)).toBe(before);

    // Nothing was lost: the draft still holds what was typed.
    await waitForStoredDraft(page, "javascript:alert(1)");
    await page.reload();
    await expect(page.getByLabel("URL").first()).toHaveValue("javascript:alert(1)");
  });

  test("backs up, restores and clears data", async ({ page }) => {
    await page.goto("/");
    await waitForPreview(page);
    await page.getByLabel("Full name").fill("Backup Person");
    await waitForStoredDraft(page, "Backup Person");

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download JSON backup" }).click();
    const backup = await downloadPromise;
    const backupPath = await backup.path();
    expect(backup.suggestedFilename()).toMatch(/resume-backup-.*\.json$/);

    // Clear everything, then restore from the file.
    await page.getByRole("button", { name: "Clear all data" }).click();
    await page.getByRole("button", { name: "Delete everything" }).click();
    await expect(page.getByLabel("Full name")).toHaveValue("");

    await page.setInputFiles('input[type="file"]', backupPath);
    await expect(page.getByRole("group", { name: "Confirm restore" })).toBeVisible();
    await page.getByRole("button", { name: "Replace resume" }).click();
    await expect(page.getByLabel("Full name")).toHaveValue("Backup Person");
  });

  test("rejects a backup that is not a resume", async ({ page }) => {
    await page.goto("/");
    await waitForPreview(page);
    await page.getByLabel("Full name").fill("Untouched Person");
    await waitForStoredDraft(page, "Untouched Person");

    await page.setInputFiles('input[type="file"]', {
      name: "notes.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"hello":"world"}'),
    });

    await expect(page.getByTestId("import-error")).toContainText("does not contain resume data");
    await expect(page.getByLabel("Full name")).toHaveValue("Untouched Person");
  });
});

/**
 * Template switching, with the real compiler and real fonts in a browser.
 *
 * These specs cover the things a unit test cannot: that each template's fonts
 * are fetched from our own server and only when that template is chosen, that
 * the browser survives switching between all three plus a reload with the data
 * intact, and that the downloaded PDF really is set in that template's font.
 */
test.describe("PDF templates", () => {
  /** Every font file the page has asked for, in order. */
  function watchFontRequests(page: Page): string[] {
    const requested: string[] = [];
    page.on("request", (request) => {
      const url = request.url();
      if (url.includes("/fonts/")) requested.push(url);
    });
    return requested;
  }

  async function pdfFromDownload(page: Page): Promise<Buffer> {
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PDF" }).click();
    const download = await downloadPromise;
    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks);
  }

  test("switches template, keeps every field and remembers the choice", async ({ page }) => {
    const fonts = watchFontRequests(page);
    await page.goto("/");
    await waitForPreview(page);
    await waitForPreviewText(page, "ALEX RIVERA");

    // FAANGPath is the default, and no other template's fonts are fetched.
    await expect(page.getByTestId("template-faangpath")).toBeChecked();
    expect(fonts.some((url) => url.includes("xcharter"))).toBe(false);
    expect(fonts.some((url) => url.includes("sourcesans3"))).toBe(false);
    expect(fonts.some((url) => url.includes("fontawesome7"))).toBe(false);
    expect(fonts.some((url) => url.includes("NewCM10"))).toBe(true);

    await page.getByLabel("Full name").fill("Grace Hopper");
    await waitForPreviewText(page, "GRACE HOPPER");

    await page.getByTestId("template-engineeringresumes").check();
    await waitForPreview(page);
    // The new template prints the name as typed rather than in small caps.
    await waitForPreviewText(page, "Grace Hopper");
    await expect(page.getByTestId("template-engineeringresumes")).toBeChecked();

    // The data is untouched, and the choice is saved with it.
    await expect(page.getByLabel("Full name")).toHaveValue("Grace Hopper");
    await waitForStoredDraft(page, '"template": "engineeringresumes"');
    // XCharter is now on the wire, from this origin only.
    await expect
      .poll(() => fonts.filter((url) => url.includes("xcharter")).length, { timeout: 20_000 })
      .toBeGreaterThan(0);

    // The third template: Source Sans 3 and the icon fonts, still from us.
    await page.getByTestId("template-classic").check();
    await waitForPreview(page);
    await waitForPreviewText(page, "Grace Hopper");
    await expect(page.getByTestId("template-classic")).toBeChecked();
    await expect(page.getByLabel("Full name")).toHaveValue("Grace Hopper");
    await waitForStoredDraft(page, '"template": "classic"');
    await expect
      .poll(() => fonts.filter((url) => url.includes("sourcesans3")).length, { timeout: 20_000 })
      .toBeGreaterThan(0);
    // Nothing icon-related is ever fetched: the icons ship inside the template.
    expect(fonts.some((url) => url.includes("fontawesome"))).toBe(false);
    expect(fonts.every((url) => new URL(url).origin === new URL(page.url()).origin)).toBe(true);

    await page.reload();
    await waitForPreview(page);
    await expect(page.getByTestId("template-classic")).toBeChecked();
    await expect(page.getByTestId("template-engineeringresumes")).not.toBeChecked();
    await expect(page.getByLabel("Full name")).toHaveValue("Grace Hopper");
    await waitForPreviewText(page, "Grace Hopper");
  });

  test("downloads a PDF set in the chosen template's font", async ({ page }) => {
    await page.goto("/");
    await waitForPreview(page);
    await waitForPreviewText(page, "ALEX RIVERA");

    const faangpathPdf = await pdfFromDownload(page);
    expect(faangpathPdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(faangpathPdf.includes(Buffer.from("NewCM10"))).toBe(true);

    await page.getByTestId("template-engineeringresumes").check();
    await waitForPreviewText(page, "Alex Rivera");

    const engineeringPdf = await pdfFromDownload(page);
    expect(engineeringPdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(engineeringPdf.includes(Buffer.from("XCharter"))).toBe(true);
    expect(engineeringPdf.includes(Buffer.from("NewCM10"))).toBe(false);

    await page.getByTestId("template-classic").check();
    await waitForPreviewText(page, "Alex Rivera");

    const classicPdf = await pdfFromDownload(page);
    expect(classicPdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(classicPdf.includes(Buffer.from("SourceSans3"))).toBe(true);
    // The contact icons are vector art: no icon font is embedded or downloaded.
    expect(classicPdf.includes(Buffer.from("FontAwesome"))).toBe(false);
    expect(classicPdf.includes(Buffer.from("/Subtype /Image"))).toBe(false);
    expect(classicPdf.includes(Buffer.from("NewCM10"))).toBe(false);
    expect(classicPdf.includes(Buffer.from("XCharter"))).toBe(false);
  });

  test("opens a backup saved before templates existed in FAANGPath", async ({ page }) => {
    await page.goto("/");
    await waitForPreview(page);

    // A backup from the previous version: no "template" key at all.
    const older = {
      app: "resume-generator",
      format: 1,
      savedAt: new Date().toISOString(),
      resume: {
        version: 1,
        basics: { name: "Older Backup", headline: "", email: "", phone: "", location: "", links: [] },
        summary: "",
        education: [],
        skills: [],
        experience: [],
        projects: [],
        customSections: [],
        sectionOrder: ["summary", "education", "skills", "experience", "projects"],
      },
    };

    await page.setInputFiles('input[type="file"]', {
      name: "old-backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(older)),
    });
    await page.getByRole("button", { name: "Replace resume" }).click();

    await expect(page.getByLabel("Full name")).toHaveValue("Older Backup");
    await expect(page.getByTestId("template-faangpath")).toBeChecked();
    await waitForPreview(page);
  });
});
