/**
 * Browser wiring for the Typst engine.
 *
 * Everything is served from our own origin: the wasm modules are copied into
 * `public/typst/` by `scripts/prepare-typst-wasm.mjs` and the fonts live in
 * `public/fonts`. Nothing is fetched from a CDN, and no analytics or
 * third-party calls are made.
 */
import { createEngine, type TypstEngine } from "./engine";
import type { TemplateFont } from "../templates/registry";

/**
 * The live engine, together with the fonts it was built with. A Typst engine
 * keeps its fonts for its whole lifetime, so switching to a template that needs
 * a different family means building a new engine; the previous one is dropped
 * so two multi-megabyte compilers are never held at once.
 */
let current: { key: string; promise: Promise<TypstEngine> } | null = null;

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
 * Returns an engine that can render `template`.
 *
 * The compiler and the template's fonts are fetched on first use and reused
 * while the same template stays selected. Fonts for the other template are
 * never requested until it is actually chosen, and nothing comes from a CDN.
 *
 * A failed start clears the cache, so "Retry" really tries again.
 */
export function getEngine(
  template: { fonts: readonly TemplateFont[] },
  onProgress?: ProgressHandler,
): Promise<TypstEngine> {
  const key = template.fonts.map((font) => font.file).join("|");
  if (current?.key === key) return current.promise;

  let promise: Promise<TypstEngine>;
  promise = createEngine({
    compilerWasm: () => fetchBytes(publicUrl("typst/typst_ts_web_compiler_bg.wasm"), onProgress),
    rendererWasm: () => fetchBytes(publicUrl("typst/typst_ts_renderer_bg.wasm"), onProgress),
    fonts: () =>
      Promise.all(template.fonts.map((font) => fetchBytes(publicUrl(`fonts/${font.file}`), onProgress))),
  }).catch((error: unknown) => {
    if (current?.promise === promise) current = null;
    throw error;
  });

  current = { key, promise };
  return promise;
}

/** Drops the cached engine so the next call builds (and downloads) it again. */
export function resetEngine(): void {
  current = null;
}
