/**
 * Build post-step.
 *
 * Two things this app needs from the static output:
 *
 *  1. `404.html` — Vercel serves the file at the output root for any path it
 *     cannot match, with a real 404 status. Copying the built shell there is
 *     what gives unknown URLs (and `/api/analyze`) the custom page *and* the
 *     correct status, without a catch-all rewrite that would turn every miss
 *     into a 200.
 *  2. A check that the build contains no server code at all. The old app had
 *     `api/analyze.js`; this one must never ship a function by accident.
 */
import { copyFile, readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";

const dist = "dist";
const indexPath = join(dist, "index.html");
const notFoundPath = join(dist, "404.html");

if (!existsSync(indexPath)) {
  throw new Error("postbuild: dist/index.html is missing — did the Vite build run?");
}

await copyFile(indexPath, notFoundPath);

const html = await readFile(indexPath, "utf8");
if (!/\/assets\/[\w.-]+\.js/.test(html)) {
  throw new Error("postbuild: index.html does not reference a hashed bundle");
}

const forbidden = ["api", "api.js", "server", "functions"];
for (const name of forbidden) {
  if (existsSync(join(dist, name))) {
    throw new Error(`postbuild: unexpected server output in dist/${name}`);
  }
}

const size = (await stat(notFoundPath)).size;
console.log(`postbuild: wrote dist/404.html (${size} bytes); no server output in dist/`);
