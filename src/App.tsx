import { useCallback, useEffect, useState } from "react";
import { sampleResume } from "./model/sample";
import { serializeResume } from "./model/resume";
import { getTemplate, FAANGPATH } from "./templates/registry";
import { getEngine } from "./typst/browser";

type Status =
  | { state: "loading" }
  | { state: "ready"; durationMs: number }
  | { state: "error"; message: string };

/** Triggers a browser download without touching the network. */
function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

function fileNameFor(name: string): string {
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${slug || "resume"}.pdf`;
}

export default function App() {
  const template = getTemplate(FAANGPATH.id);
  const [svg, setSvg] = useState<string>("");
  const [status, setStatus] = useState<Status>({ state: "loading" });
  const [isExporting, setIsExporting] = useState(false);
  const resumeJson = serializeResume(sampleResume);

  const render = useCallback(async () => {
    setStatus({ state: "loading" });
    try {
      const engine = await getEngine();
      const result = await engine.toSvg(template.source, resumeJson);
      setSvg(result.svg);
      setStatus({ state: "ready", durationMs: result.durationMs });
    } catch (error) {
      setStatus({ state: "error", message: error instanceof Error ? error.message : String(error) });
    }
  }, [template.source, resumeJson]);

  useEffect(() => {
    void render();
  }, [render]);

  async function exportPdf() {
    setIsExporting(true);
    try {
      const engine = await getEngine();
      const pdf = await engine.toPdf(template.source, resumeJson);
      const bytes = pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength) as ArrayBuffer;
      saveBlob(new Blob([bytes], { type: "application/pdf" }), fileNameFor(sampleResume.basics.name));
    } catch (error) {
      setStatus({ state: "error", message: error instanceof Error ? error.message : String(error) });
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <h1 className="text-lg font-semibold">Resume Generator</h1>
            <p className="text-sm text-slate-500">
              Phase 1 preview — sample data, live Typst rendering, PDF export.
            </p>
          </div>
          <button
            type="button"
            onClick={exportPdf}
            disabled={isExporting || status.state === "error"}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isExporting ? "Preparing PDF…" : "Download PDF"}
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-6 py-6 lg:grid-cols-[18rem_1fr]">
        <aside className="space-y-4">
          <section className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-500">Template</h2>
            <p className="mt-1 font-medium">{template.label}</p>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              {template.credit.name} by {template.credit.author}, licensed{" "}
              <a
                className="text-blue-700 underline"
                href={template.credit.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                {template.credit.license}
              </a>
              . {template.credit.changes} Full details in{" "}
              <code className="text-[0.7rem]">licenses/FAANGPATH-SIMPLE.md</code>.
            </p>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-4 text-sm">
            <h2 className="text-sm font-semibold text-slate-500">Render status</h2>
            {status.state === "loading" && <p className="mt-1 text-slate-500">Compiling…</p>}
            {status.state === "ready" && (
              <p className="mt-1 text-slate-700">
                Rendered in {status.durationMs} ms. Pages are drawn by Typst in your browser; the PDF
                keeps real, selectable text.
              </p>
            )}
            {status.state === "error" && (
              <p className="mt-1 whitespace-pre-wrap text-red-700" role="alert">
                {status.message}
              </p>
            )}
          </section>
        </aside>

        <section
          className="resume-preview overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm"
          aria-label="Resume preview"
          aria-busy={status.state === "loading"}
          // The SVG is produced locally by Typst from JSON data, never from HTML.
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      </main>
    </div>
  );
}
