import { expect, test, type Page } from "@playwright/test";
import { unzipSync } from "fflate";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import {
  downloadBytes,
  downloadFile,
  storedResume,
  waitForPreview,
  waitForPreviewText,
  waitForStoredDraft,
} from "./support";

/**
 * The production bundle, end to end.
 *
 * `playwright.config.ts` builds the app and serves `dist/` with `vite preview`,
 * so these specs see hashed asset names, no dev-server client, and lazy chunks
 * that only arrive when a template or the DOCX writer is used for the first time.
 */

/** Text runs of a PDF, the way a reader or an ATS would extract them. */
async function pdfText(bytes: Buffer): Promise<string> {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: true }).promise;
  const parts: string[] = [];
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const content = await (await doc.getPage(pageNumber)).getTextContent();
    for (const item of content.items) if ("str" in item) parts.push(item.str);
  }
  return parts.join(" ");
}

/** PDF text, flattened and lowercased: templates decide the casing of the name. */
async function flatPdfText(bytes: Buffer): Promise<string> {
  return (await pdfText(bytes)).replace(/\s+/g, " ").toLowerCase();
}

/**
 * The bytes of `word/document.xml` inside a DOCX download, lowercased.
 *
 * The exported name is printed the way the resume prints it, which for the
 * FAANGPath layout is upper case, so text assertions compare case-insensitively.
 */
function docxDocumentXml(bytes: Buffer): string {
  const entries = unzipSync(new Uint8Array(bytes));
  const entry = entries["word/document.xml"];
  expect(entry, "the DOCX should contain word/document.xml").toBeTruthy();
  return new TextDecoder().decode(entry).toLowerCase();
}

const TEMPLATES = [
  { id: "faangpath", name: "ALEX RIVERA", font: "NewCM10" },
  { id: "engineeringresumes", name: "Alex Rivera", font: "XCharter" },
  { id: "classic", name: "Alex Rivera", font: "SourceSans3" },
] as const;

test.describe("production bundle", () => {
  test("serves hashed assets from dist, with no dev server client", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);

    const assets = await page.evaluate(() => ({
      scripts: [...document.querySelectorAll("script[src]")].map((node) => node.getAttribute("src") ?? ""),
      styles: [...document.querySelectorAll('link[rel="stylesheet"]')].map((node) => node.getAttribute("href") ?? ""),
      modules: performance.getEntriesByType("resource").map((entry) => entry.name),
    }));

    expect(assets.scripts.length).toBeGreaterThan(0);
    for (const path of [...assets.scripts, ...assets.styles]) {
      // Hashed by Vite, so a deploy can never mix two versions of the app.
      expect(path, path).toMatch(/^\/assets\/[\w.-]+-[A-Za-z0-9_-]{8}\.(js|css)$/);
    }
    // The dev server injects /@vite/client and un-hashed module paths.
    expect(assets.modules.some((url) => url.includes("/@vite/"))).toBe(false);
    expect(assets.modules.some((url) => url.includes("/src/main.tsx"))).toBe(false);
  });

  for (const template of TEMPLATES) {
    test(`renders and downloads the ${template.id} template`, async ({ page }) => {
      await page.goto("/app");
      await waitForPreview(page);

      if (template.id !== "faangpath") {
        await page.getByTestId(`template-${template.id}`).check();
        await waitForPreview(page);
      }
      await waitForPreviewText(page, template.name);

      const pdf = await downloadFile(page, page.getByRole("button", { name: "Download PDF" }));
      expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
      // The template's own font is embedded; the other templates' are not.
      expect(pdf.includes(Buffer.from(template.font))).toBe(true);
      for (const other of TEMPLATES.filter((candidate) => candidate.id !== template.id)) {
        expect(pdf.includes(Buffer.from(other.font)), `${template.id} must not embed ${other.font}`).toBe(false);
      }
      expect(await flatPdfText(pdf)).toContain("alex rivera");
    });
  }

  test("downloads a DOCX of the edited resume", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);

    await page.getByLabel("Full name").fill("Production Docx");
    await waitForStoredDraft(page, "Production Docx");

    const docx = await downloadFile(page, page.getByTestId("download-docx"));
    // A DOCX is a zip, so it starts with the local file header magic.
    expect(docx.subarray(0, 2).toString()).toBe("PK");
    expect(docxDocumentXml(docx)).toContain("production docx");
  });

  test("keeps the draft across a reload", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);

    await page.getByLabel("Full name").fill("Reload Survivor");
    await waitForStoredDraft(page, "Reload Survivor");

    await page.reload();
    await expect(page.getByLabel("Full name")).toHaveValue("Reload Survivor");
    const stored = await storedResume(page);
    expect((stored.basics as { name: string }).name).toBe("Reload Survivor");
  });

  test("round-trips a JSON backup", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);

    await page.getByLabel("Full name").fill("Backup Original");
    await waitForStoredDraft(page, "Backup Original");

    const backup = await downloadFile(page, page.getByRole("button", { name: "Download JSON backup" }));
    const parsed = JSON.parse(backup.toString("utf8")) as { app: string; format: number; resume: { basics: { name: string } } };
    expect(parsed.app).toBe("resume-generator");
    expect(parsed.format).toBe(1);
    expect(parsed.resume.basics.name).toBe("Backup Original");

    // Change the draft, then restore the file we just exported.
    await page.getByLabel("Full name").fill("Changed Since Backup");
    await waitForStoredDraft(page, "Changed Since Backup");

    await page.setInputFiles('input[type="file"]', {
      name: "resume-backup.json",
      mimeType: "application/json",
      buffer: backup,
    });
    await page.getByRole("button", { name: "Replace resume" }).click();

    await expect(page.getByLabel("Full name")).toHaveValue("Backup Original");
    const restoredPdf = await downloadFile(page, page.getByRole("button", { name: "Download PDF" }));
    expect(await flatPdfText(restoredPdf)).toContain("backup original");
  });

  test("fetches the engine once and each template's fonts only when needed", async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));

    await page.goto("/app");
    await waitForPreview(page);

    const engineRequests = requests.filter((url) => url.includes("/typst/") && url.endsWith(".wasm"));
    expect(engineRequests.length).toBeGreaterThan(0);
    expect(requests.some((url) => url.includes("/fonts/NewCM10"))).toBe(true);
    expect(requests.some((url) => url.includes("/fonts/xcharter"))).toBe(false);
    expect(requests.some((url) => url.includes("/fonts/sourcesans3"))).toBe(false);

    await page.getByTestId("template-engineeringresumes").check();
    await waitForPreviewText(page, "Alex Rivera");
    await expect.poll(() => requests.filter((url) => url.includes("/fonts/xcharter")).length, { timeout: 30_000 }).toBeGreaterThan(0);
    expect(requests.some((url) => url.includes("/fonts/sourcesans3"))).toBe(false);

    await page.getByTestId("template-classic").check();
    await waitForPreviewText(page, "Alex Rivera");
    await expect
      .poll(() => requests.filter((url) => url.includes("/fonts/sourcesans3")).length, { timeout: 30_000 })
      .toBeGreaterThan(0);
    // Every one of them came from this app's own origin.
    const origin = new URL(page.url()).origin;
    expect(requests.every((url) => new URL(url).origin === origin)).toBe(true);
  });

  test("never puts resume data on the network", async ({ page }) => {
    await page.goto("/app");
    await waitForPreview(page);

    const marker = "Zephyr Quillfeather";
    const origin = new URL(page.url()).origin;
    const sent: { url: string; method: string; body: string | null }[] = [];
    const sockets: string[] = [];
    page.on("request", (request) => sent.push({ url: request.url(), method: request.method(), body: request.postData() }));
    page.on("websocket", (socket) => sockets.push(socket.url()));

    // Typing, compiling and exporting a PDF must not need the network at all.
    await page.getByLabel("Full name").fill(marker);
    await waitForPreviewText(page, marker.toUpperCase());
    await waitForStoredDraft(page, marker);

    const pdf = await downloadFile(page, page.getByRole("button", { name: "Download PDF" }));
    expect(await flatPdfText(pdf)).toContain(marker.toLowerCase());
    expect(sent, "typing and PDF export make no requests").toEqual([]);

    // The DOCX writer is a lazy chunk: that is the one request allowed, and it
    // is a same-origin JavaScript file with no resume data in it.
    const docx = await downloadFile(page, page.getByTestId("download-docx"));
    expect(docxDocumentXml(docx)).toContain(marker.toLowerCase());
    for (const request of sent) {
      expect(new URL(request.url).origin, request.url).toBe(origin);
      expect(request.url).not.toContain("Zephyr");
      expect(request.body ?? "").not.toContain("Zephyr");
    }

    // Nothing opened a socket, and nothing left the device with the data.
    expect(sockets).toEqual([]);
    expect(sent.every((request) => request.method === "GET")).toBe(true);
  });
});
