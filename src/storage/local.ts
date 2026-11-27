/**
 * Draft storage in the browser.
 *
 * Uses `localStorage` only: there is no backend, so a resume never leaves the
 * device. Every failure is reported instead of thrown, because losing a draft
 * quietly is the one thing this app must not do.
 */
import { decodeResume, encodeResume, type DecodeResult } from "../model/draft";
import type { Resume } from "../model/resume";

export const STORAGE_KEY = "resume-generator/draft";

export type LoadResult =
  | { status: "empty" }
  | { status: "loaded"; decoded: Extract<DecodeResult, { ok: true }> }
  | { status: "unreadable"; message: string; raw: string };

export type WriteResult = { ok: true } | { ok: false; message: string };

/** localStorage can throw just by being touched (privacy mode, blocked cookies). */
function storage(): Storage | null {
  try {
    const candidate = globalThis.localStorage;
    if (!candidate) return null;
    return candidate;
  } catch {
    return null;
  }
}

function describe(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === "QuotaExceededError" || error.name === "NS_ERROR_DOM_QUOTA_REACHED") {
      return "Browser storage is full, so this change is not saved yet.";
    }
    if (error.name === "SecurityError") {
      return "Your browser is blocking local storage, so nothing can be saved.";
    }
    return error.message;
  }
  return String(error);
}

/** Reads the saved draft, tolerating invalid or older data. */
export function loadDraft(): LoadResult {
  const store = storage();
  if (!store) {
    return {
      status: "unreadable",
      message: "This browser is blocking local storage, so saved drafts cannot be read.",
      raw: "",
    };
  }

  let raw: string | null;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch (error) {
    return { status: "unreadable", message: describe(error), raw: "" };
  }
  if (!raw) return { status: "empty" };

  const decoded = decodeResume(raw);
  if (!decoded.ok) return { status: "unreadable", message: decoded.message, raw };
  return { status: "loaded", decoded };
}

/** Writes the draft. The in-memory resume is kept even when this fails. */
export function saveDraft(resume: Resume): WriteResult {
  const store = storage();
  if (!store) return { ok: false, message: "This browser is blocking local storage, so nothing is saved." };
  try {
    store.setItem(STORAGE_KEY, encodeResume(resume));
    return { ok: true };
  } catch (error) {
    return { ok: false, message: describe(error) };
  }
}

export function clearDraft(): WriteResult {
  const store = storage();
  if (!store) return { ok: false, message: "This browser is blocking local storage." };
  try {
    store.removeItem(STORAGE_KEY);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: describe(error) };
  }
}

/** Raw stored text, offered to the user when a draft cannot be decoded. */
export function readStoredDraft(): string | null {
  const store = storage();
  if (!store) return null;
  try {
    return store.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
