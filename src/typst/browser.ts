/**
 * Browser wiring for the Typst engine.
 *
 * Everything is served from our own origin: the two wasm modules are bundled as
 * Vite assets and the fonts live in `public/fonts`. Nothing is fetched from a
 * CDN, and no analytics or third-party calls are made.
 */
import compilerWasmUrl from "@myriaddreamin/typst-ts-web-compiler/wasm?url";
import rendererWasmUrl from "@myriaddreamin/typst-ts-renderer/wasm?url";
import { createEngine, type TypstEngine } from "./engine";

/** New Computer Modern, the Computer Modern design the LaTeX original uses. */
const FONT_FILES = [
  "NewCM10-Regular.otf",
  "NewCM10-Bold.otf",
  "NewCM10-Italic.otf",
  "NewCM10-BoldItalic.otf",
];

let enginePromise: Promise<TypstEngine> | null = null;

async function fetchBytes(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not load ${url} (HTTP ${response.status}).`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

/**
 * Returns the engine, creating it on first use. Callers can await this from an
 * effect; later calls reuse the same instance.
 */
export function getEngine(): Promise<TypstEngine> {
  enginePromise ??= createEngine({
    compilerWasm: () => fetchBytes(compilerWasmUrl),
    rendererWasm: () => fetchBytes(rendererWasmUrl),
    fonts: () => Promise.all(FONT_FILES.map((file) => fetchBytes(`${import.meta.env.BASE_URL}fonts/${file}`))),
  });
  return enginePromise;
}
