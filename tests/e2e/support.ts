import { expect, type Download, type Page } from "@playwright/test";

/**
 * Shared helpers for the end-to-end specs.
 *
 * These run against the production build (see `playwright.config.ts`), so they
 * exercise the same files a visitor's browser downloads.
 */

/** Waits until Typst has rendered the first preview, or fails with the app's error. */
export async function waitForPreview(page: Page): Promise<void> {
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

/** Text currently shown in the resume preview, without Typst's inline CSS. */
export async function previewText(page: Page): Promise<string> {
  return page.evaluate(() => {
    const svg = document.querySelector(".resume-preview svg");
    if (!svg) return "";
    const clone = svg.cloneNode(true) as Element;
    clone.querySelectorAll("style").forEach((node) => node.remove());
    return clone.textContent ?? "";
  });
}

export async function waitForPreviewText(page: Page, needle: string): Promise<void> {
  await expect
    .poll(async () => previewText(page), { timeout: 30_000, message: `preview should contain ${needle}` })
    .toContain(needle);
}

/** The stored draft, so tests can assert on data rather than pixels. */
export async function storedResume(page: Page): Promise<Record<string, unknown>> {
  const raw = await page.evaluate(() => localStorage.getItem("resume-generator/draft") ?? "");
  const parsed = JSON.parse(raw || "{}") as { resume?: Record<string, unknown> };
  return parsed.resume ?? {};
}

export async function waitForStoredDraft(page: Page, needle: string): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("resume-generator/draft") ?? ""), {
      timeout: 20_000,
      message: `the stored draft should contain ${needle}`,
    })
    .toContain(needle);
}

/** Reads a download to bytes; the caller decides what the file should contain. */
export async function downloadBytes(download: Download): Promise<Buffer> {
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

/** Clicks a download button and returns the file it produces. */
export async function downloadFile(page: Page, button: { click: () => Promise<void> }): Promise<Buffer> {
  const started = page.waitForEvent("download");
  await button.click();
  return downloadBytes(await started);
}

/**
 * How far the document overflows sideways, with the elements that cause it.
 *
 * Returned as one string so a failing assertion names the offender instead of
 * only a number, which is the difference between a one-line fix and a bisect.
 */
export async function sidewaysOverflow(page: Page): Promise<{ overflow: number; offenders: string }> {
  return page.evaluate(() => {
    const root = document.documentElement;
    const overflow = root.scrollWidth - root.clientWidth;
    const limit = root.clientWidth + 1;
    const offenders: string[] = [];
    for (const element of document.querySelectorAll<HTMLElement>("body *")) {
      const rect = element.getBoundingClientRect();
      if (rect.right <= limit || rect.width === 0 || rect.height === 0) continue;
      const style = getComputedStyle(element);
      if (style.visibility === "hidden" || style.position === "absolute" || style.position === "fixed") continue;
      const classes = typeof element.className === "string" ? element.className.split(/\s+/).slice(0, 4).join(".") : "";
      offenders.push(`${element.tagName.toLowerCase()}${classes ? `.${classes}` : ""} right=${Math.round(rect.right)}`);
    }
    return { overflow, offenders: offenders.slice(0, 8).join(" | ") };
  });
}
