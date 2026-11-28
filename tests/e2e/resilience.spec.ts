import { expect, test, type Page } from "@playwright/test";
import { unzipSync } from "fflate";
import { downloadBytes, waitForPreview, waitForPreviewText, waitForStoredDraft } from "./support";

/**
 * Failure, retry and storage paths, against the real production build.
 *
 * Network failures are injected at the browser's request layer, so what fails
 * here is exactly the request the app would have made: the 28 MB compiler, a
 * font file, or the lazily imported DOCX writer.
 */

/** Lets `count` requests through to the network untouched, aborting the first one. */
async function abortFirstRequest(page: Page, pattern: string): Promise<{ blocked: () => number }> {
  let blocked = 0;
  await page.route(pattern, async (route) => {
    if (blocked === 0) {
      blocked += 1;
      await route.abort("failed");
      return;
    }
    await route.continue();
  });
  return { blocked: () => blocked };
}

test.describe("loading and downloading the engine", () => {
  test("shows progress while the engine downloads, then renders", async ({ page }) => {
    await page.route("**/typst/typst_ts_web_compiler_bg.wasm", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 3_000));
      await route.continue();
    });

    await page.goto("/app");
    await expect(page.getByText(/Downloading the typesetting engine/)).toBeVisible();
    await expect(page.getByRole("progressbar")).toBeVisible();

    await waitForPreview(page);
    await waitForPreviewText(page, "ALEX RIVERA");
    await expect(page.getByRole("progressbar")).toHaveCount(0);
    await expect(page.getByTestId("preview-status")).toHaveText(/\d+ pages?/);
  });

  test("a failed engine download is reported and Retry really retries", async ({ page }) => {
    const attempt = await abortFirstRequest(page, "**/typst/*.wasm");

    await page.goto("/app");
    const error = page.getByTestId("preview-error");
    await expect(error).toBeVisible({ timeout: 150_000 });
    await expect(error).toHaveAttribute("role", "alert");
    expect(attempt.blocked()).toBe(1);

    // Retry re-fetches the module: the request route lets the second one through.
    await page.getByRole("button", { name: "Retry" }).click();
    await waitForPreview(page);
    await expect(page.getByTestId("preview-error")).toHaveCount(0);
    await waitForPreviewText(page, "ALEX RIVERA");

    // And the editor still works after recovering.
    await page.getByLabel("Full name").fill("Retried Engine");
    await waitForPreviewText(page, "RETRIED ENGINE");
  });

  test("a failed font download is reported and Retry recovers", async ({ page }) => {
    const attempt = await abortFirstRequest(page, "**/fonts/NewCM10-*");

    await page.goto("/app");
    await expect(page.getByTestId("preview-error")).toBeVisible({ timeout: 150_000 });
    expect(attempt.blocked()).toBe(1);

    await page.getByRole("button", { name: "Retry" }).click();
    await waitForPreview(page);
    await waitForPreviewText(page, "ALEX RIVERA");
  });
});

test.describe("DOCX writer", () => {
  test("a failed lazy chunk is reported, and Try again produces the file", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);
    await page.getByLabel("Full name").fill("Retried Writer");
    await waitForStoredDraft(page, "Retried Writer");

    // Everything the first screen needed is already loaded, so the next script
    // request is the lazily imported DOCX chunk.
    const chunk = await abortFirstRequest(page, "**/assets/*.js");

    await page.getByTestId("download-docx").click();
    const error = page.getByTestId("docx-error");
    await expect(error).toBeVisible({ timeout: 120_000 });
    await expect(error).toContainText("The DOCX could not be created");
    await expect(error).toContainText("Your resume is unchanged");
    await expect(error).toHaveAttribute("role", "alert");
    expect(chunk.blocked()).toBe(1);

    const started = page.waitForEvent("download");
    await page.getByRole("button", { name: "Try again" }).click();
    const file = await downloadBytes(await started);

    const entries = unzipSync(new Uint8Array(file));
    const documentXml = entries["word/document.xml"];
    expect(documentXml).toBeTruthy();
    expect(new TextDecoder().decode(documentXml).toLowerCase()).toContain("retried writer");
    await expect(page.getByTestId("docx-error")).toHaveCount(0);
  });
});

test.describe("browser storage", () => {
  test("a full storage is reported and the editor keeps working", async ({ page }) => {
    await page.addInitScript(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function setItem(key: string, value: string) {
        if (key.startsWith("resume-generator/")) {
          throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
        }
        return original.call(this, key, value);
      };
    });

    await page.goto("/app");
    await waitForPreview(page);

    const status = page.getByTestId("save-status");
    await expect(status).toHaveAttribute("role", "alert");
    await expect(status).toContainText("Not saved");
    await expect(status).toContainText("storage is full");

    // The draft still works in memory: editing and rendering are unaffected.
    await page.getByLabel("Full name").fill("Full Storage");
    await waitForPreviewText(page, "FULL STORAGE");
    await expect(page.getByTestId("save-status")).toContainText("Not saved");

    // And the app tells the user how to keep a copy.
    await expect(page.getByRole("button", { name: "Download JSON backup" })).toBeVisible();
  });

  test("blocked storage is explained instead of thrown", async ({ page }) => {
    // Chromium's own "block all cookies" setting makes storage calls throw,
    // which is what this reproduces without relying on browser preferences.
    await page.addInitScript(() => {
      for (const method of ["getItem", "setItem", "removeItem"] as const) {
        Storage.prototype[method] = function blocked(): never {
          throw new DOMException("Storage is blocked.", "SecurityError");
        };
      }
    });

    await page.goto("/app");
    await waitForPreview(page);

    // Loading explains what happened, offers the saved bytes for download, and
    // starts from a blank resume rather than pretending a draft was found.
    await expect(page.getByText(/blocking local storage/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Download saved data" })).toBeVisible();
    await expect(page.getByLabel("Full name")).toHaveValue("");
    await waitForPreview(page);
    await expect(page.getByTestId("preview-status")).toHaveText(/\d+ pages?/);
    await expect(page.getByTestId("save-status")).toContainText("Not saved");
  });
});

test.describe("invalid input", () => {
  test("export is refused with a reason, and nothing is downloaded", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);

    let downloads = 0;
    page.on("download", () => {
      downloads += 1;
    });

    // A link scheme is the field the schema really rejects (email has no format
    // check on purpose: a draft may be half-written).
    await page.locator("#link-0-url").fill("javascript:alert(1)");
    await expect(page.locator("#link-0-url-error")).toHaveText("Only http, https and mailto links are allowed.");

    await page.getByRole("button", { name: "Download PDF" }).click();
    const alert = page.getByRole("alert").filter({ hasText: "Fix this first" });
    await expect(alert).toBeVisible();
    await expect(alert).toContainText("http, https and mailto");

    // The negative assertion needs a moment: a download would arrive right away.
    await page.waitForTimeout(1_000);
    expect(downloads, "an invalid resume must not produce a file").toBe(0);
    await expect(page.getByRole("button", { name: "Download PDF" })).toBeEnabled();
  });
});
