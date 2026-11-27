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

/** Byte-level progress while the multi-megabyte modules download. */
export type ProgressHandler = (loadedBytes: number, totalBytes: number) => void;

/** Builds a URL inside `public/`, honouring a non-root Vite `base`. */
function publicUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path}`;
}

async function fetchBytes(url: string, onProgress?: ProgressHandler): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not load ${url} (HTTP ${response.status}).`);
  }
  const total = Number(response.headers.get("content-length") ?? 0);
  if (!onProgress || !response.body || total === 0) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    onProgress?.(bytes.byteLength, total || bytes.byteLength);
    return bytes;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.byteLength;
      onProgress(loaded, total);
    }
  }

  const bytes = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/**
 * Returns the engine, creating it on first use. Later calls reuse the same
 * instance, so the 28 MB compiler is only fetched once per session.
 *
 * A failed start clears the cached promise, so "Retry" really tries again.
 */
export function getEngine(onProgress?: ProgressHandler): Promise<TypstEngine> {
  enginePromise ??= createEngine({
    compilerWasm: () => fetchBytes(publicUrl("typst/typst_ts_web_compiler_bg.wasm"), onProgress),
    rendererWasm: () => fetchBytes(publicUrl("typst/typst_ts_renderer_bg.wasm"), onProgress),
    fonts: () =>
      Promise.all(FONT_FILES.map((file) => fetchBytes(publicUrl(`fonts/${file}`), onProgress))),
  }).catch((error: unknown) => {
    enginePromise = null;
    throw error;
  });
  return enginePromise;
}

/** Drops the cached engine so the next call downloads it again. */
export function resetEngine(): void {
  enginePromise = null;
}
