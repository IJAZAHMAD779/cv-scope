import type { PreviewState } from "../preview/usePreview";
import { Button } from "../editor/ui";

interface Props {
  preview: PreviewState;
}

/**
 * The live preview. While a new render is running the previous one stays
 * visible, so typing never flashes an empty page.
 */
export function PreviewPane({ preview }: Props) {
  const { svg, status, pages, durationMs, message, progress } = preview;
  const percent = progress === null ? null : Math.round(progress * 100);

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex items-center justify-between text-xs text-slate-600">
        <span aria-live="polite" data-testid="preview-status">
          {status === "starting" && "Preparing preview…"}
          {status === "compiling" && svg && "Updating preview…"}
          {status === "ready" && `${pages} ${pages === 1 ? "page" : "pages"}${durationMs ? ` · ${durationMs} ms` : ""}`}
          {status === "invalid" && "Preview paused — a field needs attention."}
          {status === "error" && svg && "Showing the last good preview."}
        </span>
        {status === "ready" && <span className="text-slate-600">Typst, in your browser</span>}
      </div>

      {status === "invalid" && message && (
        <p
          role="alert"
          data-testid="preview-alert"
          className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
        >
          {message}
        </p>
      )}

      {status === "error" && (
        <div
          role="alert"
          data-testid="preview-error"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900"
        >
          <p className="font-medium">The preview could not be rendered.</p>
          <p className="mt-1 break-words">{message}</p>
          <div className="mt-2">
            <Button variant="danger" onClick={preview.retry}>
              Retry
            </Button>
          </div>
        </div>
      )}

      <div className="relative flex-1 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        {svg ? (
          <div
            className={`resume-preview h-full overflow-auto ${status === "compiling" ? "opacity-70" : ""}`}
            role="region"
            aria-label="Resume preview"
            // Produced locally by Typst from JSON data; it never contains user HTML.
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        ) : (
          <div className="flex h-full min-h-72 flex-col items-center justify-center gap-3 p-8 text-center">
            {status === "error" ? (
              <p className="max-w-sm text-sm text-slate-600">
                The typesetting engine could not be loaded. Check your connection and try again — nothing you
                typed was lost.
              </p>
            ) : (
              <>
                <p className="text-sm font-medium text-slate-700">
                  {percent === null ? "Downloading the typesetting engine…" : `Downloading the typesetting engine… ${percent}%`}
                </p>
                <p className="max-w-sm text-xs text-slate-600">
                  Typst is about 28 MB and is cached by your browser after the first visit.
                </p>
                <div
                  className="h-1.5 w-56 overflow-hidden rounded-full bg-slate-200"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent ?? undefined}
                >
                  <div
                    className="h-full rounded-full bg-slate-800 transition-[width] duration-300"
                    style={{ width: percent === null ? "8%" : `${Math.max(percent, 3)}%` }}
                  />
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
