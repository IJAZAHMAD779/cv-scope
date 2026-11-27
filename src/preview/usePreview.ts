/**
 * Turns the current resume into an SVG preview.
 *
 * Three rules keep typing pleasant:
 *  - compiling waits for a short pause in typing (debounce);
 *  - the last successful preview stays on screen while the next one compiles;
 *  - results from an older draft are discarded, so the preview can never jump
 *    back to stale content when a slow compile finishes after a newer one.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { trySerializeResume, type Resume } from "../model/resume";
import { getEngine, resetEngine } from "../typst/browser";

/** How long to wait after the last keystroke before compiling. */
const DEBOUNCE_MS = 400;

export type PreviewStatus = "starting" | "compiling" | "ready" | "invalid" | "error";

export interface PreviewState {
  status: PreviewStatus;
  /** Last successful render; empty until the first compile succeeds. */
  svg: string;
  pages: number;
  durationMs?: number;
  message?: string;
  /** Download progress of the compiler, 0–1, or null when unknown. */
  progress: number | null;
  retry: () => void;
}

interface Internal {
  status: PreviewStatus;
  svg: string;
  pages: number;
  durationMs?: number;
  message?: string;
  progress: number | null;
}

const countPages = (svg: string): number => (svg.match(/class="typst-page"/g) ?? []).length;

export function usePreview(templateSource: string, resume: Resume): PreviewState {
  const [state, setState] = useState<Internal>({
    status: "starting",
    svg: "",
    pages: 0,
    progress: null,
  });
  const [attempt, setAttempt] = useState(0);
  /** Increments for every draft we ask to render; older answers are ignored. */
  const generation = useRef(0);

  const serialized = useMemo(() => trySerializeResume(resume), [resume]);

  useEffect(() => {
    if (!serialized.ok) {
      // Nothing to render: keep the last good preview and explain why.
      setState((current) => ({ ...current, status: "invalid", message: serialized.message }));
      return;
    }

    generation.current += 1;
    const myGeneration = generation.current;
    setState((current) => ({ ...current, status: current.svg ? "compiling" : "starting" }));

    const timer = setTimeout(() => {
      void (async () => {
        try {
          const engine = await getEngine((loaded, total) => {
            if (myGeneration !== generation.current) return;
            const progress = total > 0 ? Math.min(loaded / total, 1) : null;
            setState((current) => (current.svg ? current : { ...current, progress }));
          });
          if (myGeneration !== generation.current) return;

          const result = await engine.toSvg(templateSource, serialized.json);
          if (myGeneration !== generation.current) return;

          setState({
            status: "ready",
            svg: result.svg,
            pages: countPages(result.svg),
            durationMs: result.durationMs,
            progress: 1,
          });
        } catch (error) {
          if (myGeneration !== generation.current) return;
          setState((current) => ({
            ...current,
            status: "error",
            message: error instanceof Error ? error.message : String(error),
          }));
        }
      })();
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [serialized, templateSource, attempt]);

  const retry = useCallback(() => {
    resetEngine();
    setState((current) => ({ ...current, status: "starting", message: undefined, progress: null }));
    setAttempt((value) => value + 1);
  }, []);

  return { ...state, retry };
}
