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
import type { Template } from "../templates/registry";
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
  /** Template the current `svg` was rendered with, so a switch cannot pass an
   *  old template's pages off as the new one. */
  templateId: string;
  svg: string;
  pages: number;
  durationMs?: number;
  message?: string;
  progress: number | null;
}

const countPages = (svg: string): number => (svg.match(/class="typst-page"/g) ?? []).length;

export function usePreview(template: Template, resume: Resume): PreviewState {
  const [state, setState] = useState<Internal>({
    status: "starting",
    templateId: template.id,
    svg: "",
    pages: 0,
    progress: null,
  });
  const [attempt, setAttempt] = useState(0);
  /** Increments for every draft we ask to render; older answers are ignored. */
  const generation = useRef(0);

  const serialized = useMemo(() => trySerializeResume(resume), [resume]);
  const templateSource = template.source;
  /** A string, so re-rendering the parent cannot retrigger the effect. */
  const fontKey = useMemo(() => template.fonts.map((font) => font.file).join("|"), [template]);

  useEffect(() => {
    if (!serialized.ok) {
      // Nothing to render: keep the last good preview and explain why.
      setState((current) => ({ ...current, status: "invalid", message: serialized.message }));
      return;
    }

    generation.current += 1;
    const myGeneration = generation.current;
    setState((previous) => {
      // Switching templates: the pages on screen belong to the old layout, so
      // drop them instead of letting a slow compile show the wrong template.
      if (previous.templateId !== template.id) {
        return { status: "starting", templateId: template.id, svg: "", pages: 0, progress: null };
      }
      return { ...previous, status: previous.svg ? "compiling" : "starting" };
    });

    const timer = setTimeout(() => {
      void (async () => {
        try {
          const engine = await getEngine(template, (loaded, total) => {
            if (myGeneration !== generation.current) return;
            const progress = total > 0 ? Math.min(loaded / total, 1) : null;
            setState((current) => (current.svg ? current : { ...current, progress }));
          });
          if (myGeneration !== generation.current) return;

          const result = await engine.toSvg(templateSource, serialized.json);
          if (myGeneration !== generation.current) return;

          setState({
            status: "ready",
            templateId: template.id,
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
  }, [serialized, template, templateSource, fontKey, attempt]);

  const retry = useCallback(() => {
    resetEngine();
    setState((current) => ({ ...current, status: "starting", message: undefined, progress: null }));
    setAttempt((value) => value + 1);
  }, []);

  return { ...state, retry };
}
