import { expect, test } from "@playwright/test";
import { sidewaysOverflow, waitForPreview, waitForPreviewText } from "./support";

/**
 * Phone-sized layout (the `mobile` project in `playwright.config.ts` runs this
 * file with a Pixel 7 viewport). Below the `lg` breakpoint the app shows one
 * pane at a time: the editor, or the preview, chosen with the tab buttons.
 */

test.describe("narrow screens", () => {
  test("shows one pane at a time and switches with the tabs", async ({ page }) => {
    await page.goto("/app");

    const editorTab = page.getByRole("button", { name: "Editor" });
    const previewTab = page.getByRole("button", { name: "Preview" });
    await expect(editorTab).toHaveAttribute("aria-pressed", "true");
    await expect(previewTab).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByLabel("Full name")).toBeVisible();

    await previewTab.click();
    await expect(previewTab).toHaveAttribute("aria-pressed", "true");
    await expect(editorTab).toHaveAttribute("aria-pressed", "false");
    // The editor leaves the layout, it is not merely covered by the preview.
    await expect(page.getByLabel("Full name")).toBeHidden();

    await waitForPreview(page);
    await waitForPreviewText(page, "ALEX RIVERA");

    await editorTab.click();
    await expect(page.getByLabel("Full name")).toBeVisible();
  });

  test("fits the viewport without sideways scrolling", async ({ page }) => {
    await page.goto("/app");

    const overflow = () =>
      page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));

    const editView = await overflow();
    expect(editView.scrollWidth, "editor view").toBeLessThanOrEqual(editView.clientWidth + 1);

    await page.getByRole("button", { name: "Preview" }).click();
    await waitForPreview(page);
    const previewView = await overflow();
    expect(previewView.scrollWidth, "preview view").toBeLessThanOrEqual(previewView.clientWidth + 1);
  });

  test("keeps the download buttons on screen", async ({ page }) => {
    await page.goto("/app");

    const viewport = page.viewportSize();
    expect(viewport).not.toBeNull();

    for (const button of [page.getByRole("button", { name: "Download PDF" }), page.getByTestId("download-docx")]) {
      await expect(button).toBeVisible();
      await expect(button).toBeEnabled();
      const box = await button.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(viewport!.width);
    }
  });

  test("the landing page fits a phone and its menu reaches the editor", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1, name: /Write your resume/ })).toBeVisible();
    const { overflow, offenders } = await sidewaysOverflow(page);
    expect(overflow, offenders).toBeLessThanOrEqual(1);

    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Editor", exact: true }).click();

    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("button", { name: "Preview" })).toBeVisible();
  });

  test("the phone menu opens and closes from the keyboard", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("button", { name: "Menu" }).click();
    const editorLink = page
      .getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "Editor", exact: true });
    await expect(editorLink).toBeVisible();

    // Escape closes it, and closing is immediate: the panel leaves the tree.
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Menu" })).toHaveAttribute("aria-expanded", "false");
    await expect(editorLink).toHaveCount(0);
  });
});
