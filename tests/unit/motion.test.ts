import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Motion contract, checked without a browser.
 *
 * These are the rules the ux-motion review settled on, and they are the kind
 * that regress silently: someone adds `transition: all`, someone doubles a
 * duration, someone removes the reduced-motion guard and nothing fails because
 * no unit test looks at CSS. Timing, easing and scale are asserted here; what
 * motion actually *feels* like is not — that needs eyes.
 */
const root = new URL("../../", import.meta.url);
const index = readFileSync(new URL("src/index.css", root), "utf8");
const demo = readFileSync(new URL("src/site/demo.css", root), "utf8");
const layout = readFileSync(new URL("src/site/Layout.tsx", root), "utf8");

/** Every declaration block for a selector, brace-matched one level deep. */
function block(css: string, selector: string): string {
  const start = css.indexOf(`${selector} {`);
  expect(start, `${selector} should exist`).toBeGreaterThan(-1);
  const end = css.indexOf("}", start);
  return css.slice(start, end);
}

function durations(source: string): number[] {
  return [...source.matchAll(/(\d+)ms/g)].map((match) => Number(match[1]));
}

function cssFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "node_modules" ? [] : cssFiles(path);
    return entry.name.endsWith(".css") ? [path] : [];
  });
}

const allCss = new Map(cssFiles("src").map((path) => [path, readFileSync(path, "utf8")]));

describe("reduced motion", () => {
  const guard = index.slice(index.indexOf("@media (prefers-reduced-motion: reduce)"));

  it("zeroes animation and transition durations globally", () => {
    expect(guard).toMatch(/animation-duration:\s*0\.01ms\s*!important/);
    expect(guard).toMatch(/transition-duration:\s*0\.01ms\s*!important/);
  });

  it("removes movement rather than shrinking it to a blink", () => {
    // A 0.01 ms version of a translate still fires; the named motions must be
    // switched off, and the press offset with them.
    expect(guard).toMatch(/\.rise,[\s\S]*?\.menu-panel\s*\{[^}]*animation:\s*none/);
    expect(guard).toMatch(/\.btn:active[^{]*\{[^}]*transform:\s*none/);
  });
});

describe("property discipline", () => {
  it("never animates every property", () => {
    for (const [path, css] of allCss) {
      expect(css, path).not.toMatch(/transition:\s*all\b/);
      expect(css, path).not.toMatch(/transition-property:\s*all\b/);
    }
  });

  it("has no animation that runs forever", () => {
    for (const [path, css] of allCss) {
      expect(css, path).not.toMatch(/animation[^;]*\binfinite\b/);
    }
  });
});

describe("hero entrance", () => {
  it("is one short load animation, not a long show", () => {
    const rise = block(index, ".rise");
    expect(durations(rise).every((ms) => ms > 0 && ms <= 400), rise).toBe(true);
    // Either keyword or the skill's entering curve, which is what this uses.
    expect(rise).toMatch(/ease-out|cubic-bezier\(0\.16,\s*1,\s*0\.3,\s*1\)/);
  });

  it("staggers its three groups by 30–60 ms and ends under half a second", () => {
    const two = durations(block(index, ".rise-2"))[0] ?? 0;
    const three = durations(block(index, ".rise-3"))[0] ?? 0;
    expect(two).toBeGreaterThanOrEqual(30);
    expect(two).toBeLessThanOrEqual(60);
    expect(three - two).toBeGreaterThanOrEqual(30);
    expect(three - two).toBeLessThanOrEqual(60);
    expect(three + 400).toBeLessThan(500);
  });
});

describe("the phone menu", () => {
  it("is an entry animation under 300 ms, anchored to the header edge", () => {
    const panel = block(index, ".menu-panel");
    expect(durations(panel).every((ms) => ms <= 300)).toBe(true);
    expect(panel).toContain("transform-origin: top center");
  });

  it("is actually worn by the menu that Layout renders", () => {
    expect(layout).toMatch(/id="primary-menu"[^>]*className="[^"]*\bmenu-panel\b/);
  });
});

describe("the demo", () => {
  it("keeps every CSS transition between 100 and 300 ms", () => {
    const all = durations(demo);
    expect(all.length).toBeGreaterThan(0);
    expect(all.filter((ms) => ms < 100 || ms > 300), all.join(", ")).toEqual([]);
  });

  it("adds no keyframes of its own: the loop belongs to the stage", () => {
    expect(demo).not.toMatch(/@keyframes|animation:/);
  });

  it("eases the export chip in rather than snapping it on", () => {
    const chip = block(demo, ".demo-pdf");
    expect(chip).toContain("transform: scale(0.96)");
    expect(chip).toContain("ease-out");
  });
});
