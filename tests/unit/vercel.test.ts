import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * The static-hosting contract, checked without a network.
 *
 * The old app answered `/api/analyze` with a serverless function. This build
 * must answer it with the 404 document and a real 404 status. Three things make
 * that true, and all three are asserted here because a single catch-all rewrite
 * or a stray `api/` directory would silently break it:
 *
 *   1. No serverless functions exist in the repository.
 *   2. `vercel.json` rewrites only the three real pages to the shell, with no
 *      catch-all.
 *   3. The build copies the shell to `dist/404.html`, which Vercel serves for
 *      every unmatched path.
 */
const root = new URL("../../", import.meta.url);

const vercel = JSON.parse(readFileSync(new URL("vercel.json", root), "utf8")) as {
  rewrites: { source: string; destination: string }[];
  headers: { source: string; headers: { key: string; value: string }[] }[];
};
const pkg = JSON.parse(readFileSync(new URL("package.json", root), "utf8")) as {
  scripts: Record<string, string>;
};
const postbuild = readFileSync(new URL("scripts/postbuild.mjs", root), "utf8");

describe("vercel.json", () => {
  it("rewrites exactly the client-side pages to the shell", () => {
    const sources = vercel.rewrites.map((rewrite) => rewrite.source).sort();
    expect(sources).toEqual(["/app", "/app/", "/privacy", "/privacy/", "/terms", "/terms/"].sort());
    for (const rewrite of vercel.rewrites) {
      expect(rewrite.destination, rewrite.source).toBe("/index.html");
    }
  });

  it("has no catch-all rewrite, so a miss stays a miss", () => {
    for (const rewrite of vercel.rewrites) {
      expect(rewrite.source, "no catch-all patterns").not.toMatch(/\.\*|\*|:path/);
      expect(rewrite.source, "no API paths").not.toMatch(/api/);
    }
  });

  it("does not force the shell to be cached", () => {
    const shell = vercel.headers.find((rule) => rule.source === "/index.html");
    expect(shell?.headers.find((header) => header.key === "Cache-Control")?.value).toContain("must-revalidate");
    const assets = vercel.headers.find((rule) => rule.source === "/assets/(.*)");
    expect(assets?.headers.find((header) => header.key === "Cache-Control")?.value).toContain("immutable");
  });
});

describe("no server code", () => {
  it("has no api directory of any spelling at the root", () => {
    const rootEntries = readdirSync(root);
    expect(rootEntries.filter((name) => /^api(\.[a-z]+)?$/i.test(name))).toEqual([]);
  });

  it("builds the 404 document after Vite writes dist", () => {
    expect(pkg.scripts.build).toContain("vite build");
    expect(pkg.scripts.build).toContain("node scripts/postbuild.mjs");
    expect(pkg.scripts.build.indexOf("vite build")).toBeLessThan(pkg.scripts.build.indexOf("postbuild.mjs"));
    expect(postbuild).toContain("404.html");
    expect(postbuild).toContain("index.html");
  });
});
