/**
 * DOCX export, built entirely in the browser.
 *
 * Two things matter here:
 *  - the `docx` library is imported dynamically, so the editor never pays for
 *    it until someone actually asks for a .docx (it is a separate chunk);
 *  - the resume itself is only ever turned into XML in this process. Nothing is
 *    uploaded, and the library is served from the same origin as the app.
 */
import type { Resume } from "../model/resume";
import { buildResumeDocument } from "./blocks";
import { createResumeDocument } from "./render";

/** What the export is doing, for the progress label in the UI. */
export type DocxStage = "loading" | "building" | "packing";

export interface DocxExportOptions {
  /** Called as the export moves through its stages. */
  onProgress?: (stage: DocxStage) => void;
}

/** Cached module, so a second export does not re-download the chunk. */
let library: Promise<typeof import("docx")> | null = null;

/**
 * Loads the DOCX writer on first use.
 *
 * A failed load clears the cache, so "Try again" really retries the download
 * instead of replaying the same rejected promise.
 */
export function loadDocxLibrary(): Promise<typeof import("docx")> {
  library ??= import("docx").catch((error: unknown) => {
    library = null;
    throw error;
  });
  return library;
}

/** Forgets the cached library; used by retries and by tests. */
export function resetDocxLibrary(): void {
  library = null;
}

/** Human-readable stage labels, kept next to the stages they describe. */
export const DOCX_STAGE_LABELS: Record<DocxStage, string> = {
  loading: "Loading the DOCX writer…",
  building: "Writing the document…",
  packing: "Packing the file…",
};

function documentTitle(resume: Resume): string {
  const name = resume.basics.name.trim();
  return name === "" ? "Resume" : `${name} — resume`;
}

/**
 * Builds the .docx for a resume. The caller is responsible for validating the
 * data first (the app uses the same gate as the PDF) and for saving the blob.
 */
export async function createDocxBlob(resume: Resume, options: DocxExportOptions = {}): Promise<Blob> {
  options.onProgress?.("loading");
  const docx = await loadDocxLibrary();

  options.onProgress?.("building");
  const blocks = buildResumeDocument(resume);
  const document = createResumeDocument(blocks, docx, { title: documentTitle(resume) });

  options.onProgress?.("packing");
  return docx.Packer.toBlob(document);
}
