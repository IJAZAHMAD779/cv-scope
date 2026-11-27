import { useEffect, useMemo, useRef, useState } from "react";
import { DataMenu } from "./components/DataMenu";
import { PreviewPane } from "./components/PreviewPane";
import { TemplatePicker } from "./components/TemplatePicker";
import { saveBlob, saveText, slugify } from "./components/download";
import { DOCX_STAGE_LABELS, createDocxBlob, resetDocxLibrary, type DocxStage } from "./docx/export";
import { Editor } from "./editor/Editor";
import { Button } from "./editor/ui";
import { isSampleResume, sampleResume } from "./model/sample";
import { trySerializeResume, type Resume, type TemplateId } from "./model/resume";
import { blankResume } from "./model/sections";
import { completenessHints, validateResume } from "./model/validate";
import { usePreview } from "./preview/usePreview";
import { clearDraft, loadDraft, readStoredDraft, saveDraft } from "./storage/local";
import { getTemplate } from "./templates/registry";
import { getEngine } from "./typst/browser";

/** How long to wait after the last edit before writing to localStorage. */
const SAVE_DELAY_MS = 300;

type SaveState = { status: "saved" | "saving" | "error"; message?: string };

type Notice = { tone: "error" | "info"; message: string; offerDownload?: boolean } | null;

/** State of the DOCX export: idle, working through a stage, or failed. */
type DocxState = { status: "idle" | "working" | "error"; stage?: DocxStage; message?: string };

export default function App() {
  // Load once. A stored draft always wins; a broken one is kept aside instead of
  // being overwritten, so the user can still download it.
  const [initial] = useState(() => loadDraft());
  const [resume, setResume] = useState<Resume>(() => {
    if (initial.status === "loaded") return initial.decoded.resume;
    if (initial.status === "empty") return sampleResume;
    return blankResume();
  });

  const [notice, setNotice] = useState<Notice>(() => {
    if (initial.status === "unreadable") {
      return { tone: "error", message: `Your saved draft could not be read: ${initial.message}`, offerDownload: true };
    }
    if (initial.status === "loaded" && initial.decoded.truncated) {
      return { tone: "info", message: "Your saved draft was very large, so only the first 200 entries were opened." };
    }
    if (initial.status === "loaded" && initial.decoded.repaired) {
      return { tone: "info", message: "Some saved values need attention — the messages are shown under the fields." };
    }
    return null;
  });

  const [saveState, setSaveState] = useState<SaveState>({ status: "saved" });
  const [undo, setUndo] = useState<{ label: string; resume: Resume } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [docx, setDocx] = useState<DocxState>({ status: "idle" });
  const [view, setView] = useState<"edit" | "preview">("edit");
  /** The sample banner is explanatory, so it can be put away for this visit. */
  const [sampleBannerDismissed, setSampleBannerDismissed] = useState(false);
  /** Set right after "clear all data" so the blank resume is not written back. */
  const skipNextSave = useRef(false);
  /** Latest draft, for the unload handlers below. */
  const latestResume = useRef(resume);
  latestResume.current = resume;

  const issues = useMemo(() => validateResume(resume), [resume]);
  const isSample = useMemo(() => isSampleResume(resume), [resume]);
  const showSampleBanner = isSample && !sampleBannerDismissed;
  const hints = useMemo(() => completenessHints(resume), [resume]);
  /** Unknown ids fall back to the default, so old data always has a template. */
  const template = useMemo(() => getTemplate(resume.template), [resume.template]);
  const preview = usePreview(template, resume);

  /** Single entry point for every edit, so undo and autosave cannot drift. */
  function applyChange(next: Resume, undoLabel?: string) {
    if (undoLabel) setUndo({ label: undoLabel, resume });
    setResume(next);
  }

  /**
   * Switching the PDF template. Content is untouched — only the saved
   * preference changes — so there is nothing to undo and nothing to warn about.
   */
  function chooseTemplate(id: TemplateId) {
    if (id === resume.template) return;
    applyChange({ ...resume, template: id });
  }

  // Autosave. A failed write keeps the in-memory draft and warns the user;
  // nothing is ever validated away before saving.
  useEffect(() => {
    if (skipNextSave.current) {
      skipNextSave.current = false;
      setSaveState({ status: "saved" });
      return;
    }
    setSaveState({ status: "saving" });
    const timer = setTimeout(() => {
      const result = saveDraft(resume);
      setSaveState(result.ok ? { status: "saved" } : { status: "error", message: result.message });
    }, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [resume]);

  // The debounced save leaves a window in which closing the tab (or reloading)
  // would lose the last edit. Flush the draft when the page is hidden.
  useEffect(() => {
    const flush = () => {
      if (skipNextSave.current) return;
      saveDraft(latestResume.current);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (saveState.status !== "error") return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveState.status]);

  // The undo offer expires on its own.
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 8_000);
    return () => clearTimeout(timer);
  }, [undo]);

  /**
   * The export gate. PDF and DOCX must agree on what is exportable, so both
   * call exactly this instead of each checking something slightly different.
   */
  function exportableJson(): string | null {
    const serialized = trySerializeResume(resume);
    if (serialized.ok) return serialized.json;
    setExportError(`Fix this first: ${serialized.message}`);
    return null;
  }

  async function downloadPdf() {
    const json = exportableJson();
    if (json === null) return;
    setExporting(true);
    setExportError(null);
    try {
      const engine = await getEngine(template);
      const pdf = await engine.toPdf(template.source, json);
      const bytes = pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength) as ArrayBuffer;
      saveBlob(new Blob([bytes], { type: "application/pdf" }), `${slugify(resume.basics.name, "resume")}.pdf`);
    } catch (error) {
      setExportError(`The PDF could not be created: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setExporting(false);
    }
  }

  /**
   * DOCX export. Runs from the current `resume` state, so the file always
   * contains the latest edit even when the debounced preview is still showing
   * the previous one.
   */
  async function downloadDocx() {
    if (exportableJson() === null) return;
    setDocx({ status: "working", stage: "loading" });
    try {
      const blob = await createDocxBlob(resume, {
        onProgress: (stage) => setDocx({ status: "working", stage }),
      });
      saveBlob(blob, `${slugify(resume.basics.name, "resume")}.docx`);
      setDocx({ status: "idle" });
    } catch (error) {
      setDocx({
        status: "error",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /** "Try again" re-downloads the writer if the failure happened there. */
  function retryDocx() {
    resetDocxLibrary();
    void downloadDocx();
  }

  function replaceResume(next: Resume) {
    applyChange(next);
    setNotice({ tone: "info", message: "Backup restored." });
  }

  function clearEverything() {
    const result = clearDraft();
    skipNextSave.current = true;
    setUndo(null);
    setResume(blankResume());
    setNotice(
      result.ok
        ? { tone: "info", message: "Saved draft deleted. You are starting from a blank resume." }
        : { tone: "error", message: `The draft was cleared from this page, but not from storage: ${result.message}` },
    );
  }

  /**
   * From the sample straight to an empty resume, without a scary prompt.
   *
   * The blank resume is saved like any other draft: choosing it is a decision,
   * so a reload must not quietly bring the sample back.
   */
  function startBlank() {
    setUndo(null);
    setSampleBannerDismissed(true);
    setResume(blankResume());
    setNotice({ tone: "info", message: "Started from a blank resume. Nothing from the sample was kept." });
  }

  function downloadStoredDraft() {
    saveText(readStoredDraft() ?? "", "stored-resume-data.json");
  }

  const editorHidden = view !== "edit";
  const previewHidden = view !== "preview";

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-semibold">Resume Generator</h1>
              {isSample && (
                <span
                  data-testid="sample-badge"
                  className="rounded-full bg-amber-100 px-2 py-0.5 text-[0.7rem] font-medium text-amber-900"
                >
                  Sample data
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600">
              {template.label} · everything stays in this browser
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SaveIndicator state={saveState} />
            {docx.status === "working" && (
              <span data-testid="docx-status" className="text-xs text-slate-600">
                {DOCX_STAGE_LABELS[docx.stage ?? "loading"]}
              </span>
            )}
            <Button
              testId="download-docx"
              onClick={downloadDocx}
              disabled={docx.status === "working"}
              className="!px-4 !py-2 !text-sm"
            >
              {docx.status === "working" ? "Preparing DOCX…" : "Download DOCX"}
            </Button>
            <Button variant="primary" onClick={downloadPdf} disabled={exporting} className="!px-4 !py-2 !text-sm">
              {exporting ? "Preparing PDF…" : "Download PDF"}
            </Button>
          </div>
        </div>

        <div className="mx-auto flex max-w-[1600px] gap-1 px-4 pb-2 lg:hidden">
          {(["edit", "preview"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setView(tab)}
              aria-pressed={view === tab}
              className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium ${
                view === tab ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"
              }`}
            >
              {tab === "edit" ? "Editor" : "Preview"}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto grid max-w-[1600px] gap-6 px-4 py-4 lg:grid-cols-2">
        <div className={`space-y-4 ${editorHidden ? "hidden lg:block" : ""}`}>
          {showSampleBanner && (
            <div
              role="status"
              data-testid="sample-banner"
              className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900"
            >
              <p className="max-w-prose">
                <strong>This is sample data.</strong> Everything below (Alex Rivera, the jobs, the
                links) is fictional and only here to show the template. Edit any field to make it
                yours, or start from an empty resume.
              </p>
              <div className="flex gap-2">
                <Button variant="primary" onClick={startBlank}>
                  Start blank
                </Button>
                <Button onClick={() => setSampleBannerDismissed(true)}>Keep the sample</Button>
              </div>
            </div>
          )}

          {docx.status === "error" && (
            <div
              role="alert"
              data-testid="docx-error"
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
            >
              <p className="max-w-prose">
                The DOCX could not be created: {docx.message} Your resume is unchanged.
              </p>
              <Button onClick={retryDocx}>Try again</Button>
            </div>
          )}

          {exportError && (
            <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {exportError}
            </p>
          )}

          {notice && (
            <div
              role={notice.tone === "error" ? "alert" : "status"}
              className={`flex flex-wrap items-start justify-between gap-2 rounded-md border px-3 py-2 text-xs ${
                notice.tone === "error"
                  ? "border-red-200 bg-red-50 text-red-800"
                  : "border-sky-200 bg-sky-50 text-sky-900"
              }`}
            >
              <p className="max-w-prose">{notice.message}</p>
              <div className="flex gap-2">
                {notice.offerDownload && (
                  <Button onClick={downloadStoredDraft}>Download saved data</Button>
                )}
                <Button variant="ghost" onClick={() => setNotice(null)}>
                  Dismiss
                </Button>
              </div>
            </div>
          )}

          {undo && (
            <div role="status" className="flex items-center justify-between gap-2 rounded-md bg-slate-900 px-3 py-2 text-xs text-white">
              <span>{undo.label}</span>
              <button
                type="button"
                className="rounded border border-white/30 px-2 py-0.5 font-medium hover:bg-white/10"
                onClick={() => {
                  setResume(undo.resume);
                  setUndo(null);
                }}
              >
                Undo
              </button>
            </div>
          )}

          {issues.length > 0 && (
            <p role="status" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {issues.length} {issues.length === 1 ? "field needs" : "fields need"} attention before export. Your
              work is still saved.
            </p>
          )}

          <TemplatePicker value={template.id} onChange={chooseTemplate} />

          <Editor resume={resume} issues={issues} onChange={applyChange} />

          {hints.length > 0 && (
            <section aria-label="Suggestions" className="rounded-lg border border-slate-200 bg-white px-4 py-3">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600">Suggestions</h2>
              <ul className="mt-1 space-y-1 text-xs text-slate-600">
                {hints.map((hint) => (
                  <li key={hint.path}>· {hint.message}</li>
                ))}
              </ul>
            </section>
          )}

          <DataMenu resume={resume} onReplace={replaceResume} onClear={clearEverything} />

          <section
            aria-labelledby="privacy-heading"
            data-testid="privacy-note"
            className="rounded-lg border border-slate-200 bg-white px-4 py-3"
          >
            <h2 id="privacy-heading" className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Where your data goes
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Your resume is kept as a draft in this browser&rsquo;s local storage, on this device only. There is no
              account and no server copy: nothing you type is uploaded. Clearing this site&rsquo;s data in your browser,
              or using the clear button above, deletes the draft &mdash; download a JSON backup first if you want a copy
              that survives. The typesetting engine (about 28 MB) is downloaded from this site and then cached by your
              browser; that download carries no resume content. Rendering the preview and writing the PDF or DOCX all
              happen in this tab.
            </p>
          </section>

          <p className="px-1 pb-4 text-[0.7rem] leading-relaxed text-slate-600">
            {template.credit.name} — {template.credit.author}. Licensed {template.credit.license}. {template.credit.changes}{" "}
            Fonts:{" "}
            {[...new Set(template.fonts.map((font) => `${font.family} (${font.license})`))].join(", ")}. Licences and
            sources are in <code>licenses/</code> and <code>THIRD_PARTY_NOTICES.md</code>. No ATS can be guaranteed to
            parse any resume perfectly.
          </p>
        </div>

        <div className={`${previewHidden ? "hidden lg:block" : ""} lg:sticky lg:top-24 lg:h-[calc(100vh-7rem)]`}>
          <PreviewPane preview={preview} />
        </div>
      </main>
    </div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  if (state.status === "saving") {
    return (
      <span data-testid="save-status" className="text-xs text-slate-600">
        Saving…
      </span>
    );
  }
  if (state.status === "error") {
    return (
      <span data-testid="save-status" role="alert" className="max-w-56 text-xs text-red-700">
        Not saved: {state.message}
      </span>
    );
  }
  return (
    <span data-testid="save-status" className="flex items-center gap-1 text-xs text-slate-600">
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      Saved
    </span>
  );
}
