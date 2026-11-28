import { expect, test } from "@playwright/test";
import { sidewaysOverflow } from "./support";

/**
 * The site around the editor: landing page, legal pages, navigation and the
 * 404 document.
 *
 * `vite preview` serves `dist/` the way Vercel does, with one difference that
 * this file must be honest about: a static preview has no rewrite table, so it
 * answers an unknown path with the shell and a 200. The assertions here are
 * therefore about what the visitor sees (the 404 page, never the editor). The
 * 404 *status* comes from `404.html` on Vercel, and the configuration that makes
 * that true is checked in `tests/unit/vercel.test.ts`.
 */

test.describe("landing page", () => {
  test("leads with one heading and one clear way into the editor", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Write your resume/);
    await expect(page.getByRole("link", { name: "Open the editor" }).first()).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Primary" }).first()).toBeVisible();
  });

  test("shows the product demo as an illustration, not a fake screenshot", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText(/An illustration of one loop/)).toBeVisible();
    // The stage is decorative: it is not a control and not a second page of copy.
    await expect(page.locator(".demo-window")).toBeVisible();
  });

  test("never downloads the resume engine on the landing page", async ({ page }) => {
    const heavy: string[] = [];
    page.on("request", (request) => {
      const url = request.url();
      if (url.includes("/typst/") || url.endsWith(".wasm")) heavy.push(url);
    });

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // Give any idle prefetch a chance to fire before declaring the page light.
    await page.waitForTimeout(1200);

    expect(heavy, "the Typst wasm belongs to the editor chunk, not the landing page").toEqual([]);
  });

  test("does not promise ATS compatibility or invent social proof", async ({ page }) => {
    await page.goto("/");
    const text = (await page.locator("body").innerText()).toLowerCase();

    expect(text).not.toMatch(/guaranteed ats|ats[- ]proof|100% ats/);
    expect(text).not.toMatch(/trusted by|join \d|users love|★|⭐/);
    expect(text).not.toMatch(/\+?[\d,]{3,}\s+(users|resumes|customers)/);
  });

  test("fits a 360 px phone without sideways scrolling", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForTimeout(400);

    const { overflow, offenders } = await sidewaysOverflow(page);
    expect(overflow, offenders).toBeLessThanOrEqual(1);
  });

  test("reduced motion gets the demo's still frame, not the loop", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // The stage marks itself still, and the poster already tells the story.
    await expect(page.locator(".ss-stage[data-still]")).toHaveCount(1);
    await expect(page.locator('.demo-pdf[data-show="true"]')).toHaveCount(1);
    await expect(page.locator(".demo-page-name")).toHaveText("Amara Okafor");
  });

  test("the skip link reaches the main region from the keyboard", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main")).toBeFocused();
  });
});

test.describe("navigation", () => {
  test("moves from the landing page into the editor without a reload", async ({ page }) => {
    await page.goto("/");
    // A marker on the window survives client-side navigation and is wiped by a
    // reload, so this asserts the click did not cost a document load.
    await page.evaluate("window.__clientNavigation = true");

    await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Editor", exact: true }).click();

    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("region", { name: "Resume preview" })).toBeVisible({ timeout: 150_000 });
    await expect(page.getByRole("heading", { level: 1, name: "CV Scope" })).toBeVisible();
    expect(await page.evaluate("window.__clientNavigation === true")).toBe(true);
  });

  test("the wordmark returns to the overview", async ({ page }) => {
    await page.goto("/app");
    await page.getByRole("link", { name: "CV Scope, overview" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1, name: /Write your resume/ })).toBeVisible();
  });
});

test.describe("legal pages", () => {
  test("open directly by URL and are reachable from the footer", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { level: 1, name: "Privacy policy" })).toBeVisible();
    await expect(page.getByRole("link", { name: "github.com/IJAZAHMAD779" }).first()).toHaveAttribute(
      "href",
      "https://github.com/IJAZAHMAD779",
    );

    await page.goto("/terms");
    await expect(page.getByRole("heading", { level: 1, name: "Terms of service" })).toBeVisible();
    await expect(page.getByText(/laws of Pakistan/)).toBeVisible();

    await page.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "Privacy" }).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole("heading", { level: 1, name: "Privacy policy" })).toBeVisible();
  });
});

test.describe("unknown addresses", () => {
  for (const path of ["/nonsense", "/api/analyze", "/app/settings", "/privacy/old"]) {
    test(`${path} shows the 404 page and not the editor`, async ({ page }) => {
      await page.goto(path);

      await expect(page.getByRole("heading", { level: 1, name: /not part of CV Scope/i })).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      // A 404 must not mount the editor, which would fetch the engine and read the draft.
      await expect(page.getByRole("region", { name: "Resume preview" })).toHaveCount(0);
      const typst = await page.evaluate(
        () => performance.getEntriesByType("resource").filter((entry) => (entry as PerformanceResourceTiming).name.includes("/typst/")).length,
      );
      expect(typst).toBe(0);
    });
  }

  test("the 404 page links back to the two real pages", async ({ page }) => {
    await page.goto("/nope");
    await page.getByRole("main").getByRole("link", { name: "Open the editor" }).click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { level: 1, name: "CV Scope" })).toBeVisible();
  });
});
