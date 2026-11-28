/**
 * Typst engine wrapper.
 *
 * Compiles a template (a fixed Typst program) with resume data passed as JSON
 * through `sys.inputs`. User text is therefore always *data*: Typst sees it as
 * a string value and renders it literally, so it can never become markup or
 * executable Typst.
 *
 * This module is environment agnostic. `browser.ts` supplies the wasm and font
 * bytes from same-origin files; the tests supply the same bytes from disk, so
 * both paths run through identical code.
 */
import { createTypstCompiler, type TypstCompiler } from "@myriaddreamin/typst.ts/compiler";
import { createTypstRenderer, type TypstRenderer } from "@myriaddreamin/typst.ts/renderer";
import { loadFonts } from "@myriaddreamin/typst.ts";

/**
 * Output format ids understood by the wasm compiler.
 *
 * Note: the TypeScript types suggest `"vector" | "pdf"` strings, but the wasm
 * layer only honours the numeric ids below (strings silently fall back to
 * vector). Keep these constants in sync with `CompileFormatEnum`.
 */
const FORMAT_VECTOR = 0;
const FORMAT_PDF = 1;

/** Path Typst uses for the template inside its in-memory file system. */
const MAIN_FILE = "/main.typ";

export interface EngineAssets {
  /** Raw bytes of the typst-ts-web-compiler wasm module. */
  compilerWasm: () => Promise<Uint8Array>;
  /** Raw bytes of the typst-ts-renderer wasm module. */
  rendererWasm: () => Promise<Uint8Array>;
  /** Font files, in any order. */
  fonts: () => Promise<Uint8Array[]>;
}

export interface CompileResult {
  /** Vector representation, used for previews. */
  svg: string;
  /** Wall-clock milliseconds spent compiling and rendering. */
  durationMs: number;
}

export interface TypstEngine {
  /** Compiles to SVG (one sheet with every page stacked vertically). */
  toSvg(templateSource: string, resumeJson: string): Promise<CompileResult>;
  /** Compiles to a PDF file (vector text, selectable, with link annotations). */
  toPdf(templateSource: string, resumeJson: string): Promise<Uint8Array>;
}

/**
 * Shape of a compile result as the wasm actually returns it.
 *
 * The published types omit `hasError` and type diagnostics as a union, so we
 * narrow it here instead of scattering casts through the call site.
 */
interface CompileOutput {
  result?: Uint8Array;
  hasError?: boolean;
  diagnostics?: Array<string | { severity: string; message: string }>;
}

function errorText(diagnostics: CompileOutput["diagnostics"]): string {
  return (diagnostics ?? [])
    .filter((item) => typeof item !== "string" && item.severity === "error")
    .map((item) => (typeof item === "string" ? item : item.message))
    .join("\n");
}

/**
 * Initialises the compiler and renderer once and returns a small API on top.
 * The returned engine reuses the loaded wasm and fonts for every compile.
 */
export async function createEngine(assets: EngineAssets): Promise<TypstEngine> {
  const [compilerWasm, rendererWasm, fonts] = await Promise.all([
    assets.compilerWasm(),
    assets.rendererWasm(),
    assets.fonts(),
  ]);

  const compiler: TypstCompiler = createTypstCompiler();
  const renderer: TypstRenderer = createTypstRenderer();

  await compiler.init({
    getModule: () => compilerWasm,
    // `assets: false` stops the library from also pulling fonts from a CDN.
    beforeBuild: [loadFonts(fonts, { assets: false })],
  });
  await renderer.init({ getModule: () => rendererWasm });

  async function compile(
    templateSource: string,
    resumeJson: string,
    format: typeof FORMAT_VECTOR | typeof FORMAT_PDF,
  ): Promise<Uint8Array> {
    compiler.addSource(MAIN_FILE, templateSource);
    const output: CompileOutput = await compiler.compile({
      mainFilePath: MAIN_FILE,
      root: "/",
      format,
      inputs: { resume: resumeJson },
    });

    const errors = errorText(output.diagnostics);
    if (output.hasError || errors !== "") {
      throw new Error(errors || "Typst could not compile the resume.");
    }
    if (!(output.result instanceof Uint8Array)) {
      throw new Error("Typst returned no output.");
    }
    return output.result;
  }

  return {
    async toSvg(templateSource, resumeJson) {
      const started = performance.now();
      const vector = await compile(templateSource, resumeJson, FORMAT_VECTOR);
      const svg = await renderer.renderSvg({ format: "vector", artifactContent: vector });
      return { svg, durationMs: Math.round(performance.now() - started) };
    },
    toPdf(templateSource, resumeJson) {
      return compile(templateSource, resumeJson, FORMAT_PDF);
    },
  };
}
