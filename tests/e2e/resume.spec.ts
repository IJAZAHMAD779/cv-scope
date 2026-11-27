import { expect, test, type Page } from "@playwright/test";

/**
 * The main flow, end to end with the real compiler.
 *
 * The preview is an <svg> produced by Typst, so assertions read its text content
 * rather than looking at pixels.
 */

const PDF = /^%PDF-/;

/** Waits until Typst has rendered the first preview. */
async function waitForPreview(page: Page) {
  await expect(page.locator(".resume-preview svg").first()).toBeVisible({ timeout: 120_000 });
}

/** Text currently shown in the resume preview. */
async function previewText(page: Page): Promise<string> {
  return (await page.locator(".resume-preview svg").first().textContent()) ?? "";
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

    const name = page.getByLabel("Full name");
    await name.fill("Grace Hopper");
    await waitForPreviewText(page, "GRACE HOPPER");

    // The PDF export button is available once a preview exists.
    await expect(page.getByRole("button", { name: "Download PDF" })).toBeEnabled();
  });

  test("labels the sample data and starts from blank", async ({ page }) => {
    await page.goto("/");
    await waitForPreview(page);

    await expect(page.getByText("Sample data")).toBeVisible();
    await expect(page.getByText(/This is sample data/)).toBeVisible();

    await page.getByRole("button", { name: "Start blank" }).click();

    await expect(page.getByLabel("Full name")).toHaveValue("");
    await expect(page.getByText("Sample data")).toHaveCount(0);
    await expect(page.getByText(/This is sample data/)).toHaveCount(0);

    // The blank start survives a reload instead of bringing the sample back.
    await page.reload();
    await expect(page.getByLabel("Full name")).toHaveValue("");
  });

  test("keeps the draft after a reload", async ({ page }) => {
    await page.goto("/");
    await waitForPreview(page);

    await page.getByLabel("Full name").fill("Ada Lovelace");
    await expect(page.getByText("Saved")).toBeVisible();

    await page.reload();
    await expect(page.getByLabel("Full name")).toHaveValue("Ada Lovelace");
    await waitForPreview(page);
    await waitForPreviewText(page, "ADA LOVELACE");
  });

  test("adds, reorders and deletes entries and sections", async ({ page }) => {
    await page.goto("/");
    await waitForPreview(page);

    // Add a second experience entry.
    await page.getByRole("button", { name: "+ Add experience" }).click();
    const roles = page.getByLabel("Role");
    await expect(roles).toHaveCount(3);
    await roles.last().fill("Staff Engineer");
    await waitForPreviewText(page, "Staff Engineer");

    // Move it up and check the order in the preview.
    await page.getByRole("button", { name: "Move experience 3 up" }).click();
    await expect.poll(async () => previewText(page)).toMatch(/Staff Engineer[\s\S]*Senior Software Engineer/);

    // Reorder a whole section: Education above Summary.
    await page.getByRole("button", { name: "Move section Education up" }).click();
    await expect
      .poll(async () => {
        const text = await previewText(page);
        return text.indexOf("EDUCATION") < text.indexOf("OBJECTIVE");
      })
      .toBe(true);

    // Custom sections.
    await page.getByRole("button", { name: "+ Add custom section" }).click();
    const card = page.locator("section", { hasText: "Custom section: New section" }).first();
    await card.getByLabel("Section title").fill("Publications");
    await card.getByLabel("Entries").fill("Paper on compilers");
    await waitForPreviewText(page, "PUBLICATIONS");
    await waitForPreviewText(page, "Paper on compilers");

    await card.getByRole("button", { name: "Delete section" }).click();
    await expect.poll(async () => previewText(page)).not.toContain("PUBLICATIONS");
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

    expect(pdf.subarray(0, 5).toString()).toMatch(PDF);
    expect(pdf.byteLength).toBeGreaterThan(20_000);
  });

  test("warns about an invalid link and keeps the last preview", async ({ page }) => {
    await page.goto("/");
    await waitForPreview(page);
    const before = await previewText(page);

    await page.getByLabel("URL").first().fill("javascript:alert(1)");

    await expect(page.getByText(/Preview paused/)).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "http, https and mailto" })).toBeVisible();
    // The good render is still there.
    expect(await previewText(page)).toBe(before);

    // Nothing was lost: the draft still holds what was typed.
    await page.reload();
    await expect(page.getByLabel("URL").first()).toHaveValue("javascript:alert(1)");
  });

  test("backs up, restores and clears data", async ({ page }) => {
    await page.goto("/");
    await waitForPreview(page);
    await page.getByLabel("Full name").fill("Backup Person");
    await expect(page.getByText("Saved")).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download JSON backup" }).click();
    const backup = await downloadPromise;
    const backupPath = await backup.path();
    expect(backup.suggestedFilename()).toMatch(/resume-backup-.*\.json$/);

    // Clear everything, then restore.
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
    await expect(page.getByText("Saved")).toBeVisible();

    await page.setInputFiles('input[type="file"]', {
      name: "notes.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"hello":"world"}'),
    });

    await expect(page.getByRole("alert").filter({ hasText: "does not contain resume data" })).toBeVisible();
    await expect(page.getByLabel("Full name")).toHaveValue("Untouched Person");
  });
});
