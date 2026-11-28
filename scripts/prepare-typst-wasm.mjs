/**
 * Copies the Typst wasm modules into `public/typst/` so the browser can fetch
 * them as plain files.
 *
 * Vite's `?url` import turns `.wasm` into an ESM module in dev, which fails to
 * resolve the wasm bindings. Serving the files from `public/` keeps dev and
 * production identical: a normal GET for a `.wasm` file on our own origin.
 *
 * Runs automatically before `dev`, `build` and `test` (via npm's `pre*` hooks).
 */
import { copyFile, mkdir, readdir, stat } from "node:fs/promises";
import { join } from "node:path";

const SOURCES = {
  "typst_ts_web_compiler_bg.wasm": "node_modules/@myriaddreamin/typst-ts-web-compiler/pkg",
  "typst_ts_renderer_bg.wasm": "node_modules/@myriaddreamin/typst-ts-renderer/pkg",
};

const target = join("public", "typst");
await mkdir(target, { recursive: true });

for (const [file, directory] of Object.entries(SOURCES)) {
  const from = join(directory, file);
  const to = join(target, file);
  const existing = await stat(to).catch(() => null);
  const source = await stat(from);
  if (existing && existing.size === source.size) continue;
  await copyFile(from, to);
  console.log(`copied ${file} (${(source.size / 1e6).toFixed(1)} MB)`);
}

console.log(`typst wasm ready in ${target}/:`, (await readdir(target)).join(", "));
