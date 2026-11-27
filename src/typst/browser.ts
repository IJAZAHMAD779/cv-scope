/**
 * Browser wiring for the Typst engine.
 *
 * Everything is served from our own origin: the wasm modules are copied into
 * `public/typst/` by `scripts/prepare-typst-wasm.mjs` and the fonts live in
 * `public/fonts`. Nothing is fetched from a CDN, and no analytics or
 * third-party calls are made.
 */
import { createEngine, type TypstEngine } from "./engine";

/** New Computer Modern, the Computer Modern design the LaTeX original uses. */
const FONT_FILES = [
  "NewCM10-Regular.otf",
  "NewCM10-Bold.otf",
  "NewCM10-Italic.otf",
  "NewCM10-BoldItalic.otf",
];

let enginePromise: Promise<TypstEngine> | null = null;

/** Builds a URL inside `public/`, honouring a non-root Vite `base`. */
function publicUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path}`;
}

async function fetchBytes(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not load ${url} (HTTP ${response.status}).`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

/**
 * Returns the engine, creating it on first use. Later calls reuse the same
 * instance, so the 28 MB compiler is only fetched once per session.
 */
export function getEngine(): Promise<TypstEngine> {
  enginePromise ??= createEngine({
    compilerWasm: () => fetchBytes(publicUrl("typst/typst_ts_web_compiler_bg.wasm")),
    rendererWasm: () => fetchBytes(publicUrl("typst/typst_ts_renderer_bg.wasm")),
    fonts: () => Promise.all(FONT_FILES.map((file) => fetchBytes(publicUrl(`fonts/${file}`)))),
  });
  return enginePromise;
}
