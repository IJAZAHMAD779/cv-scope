import { afterEach, describe, expect, it, vi } from "vitest";
import { STORAGE_KEY, clearDraft, loadDraft, readStoredDraft, saveDraft } from "./local";
import { sampleResume } from "../model/sample";

/** Minimal in-memory Storage, optionally failing like a full or blocked one. */
function fakeStorage(options: { failWrite?: Error; failRead?: boolean } = {}): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    key: (index: number) => [...map.keys()][index] ?? null,
    getItem: (key: string) => {
      if (options.failRead) throw new Error("read blocked");
      return map.get(key) ?? null;
    },
    setItem: (key: string, value: string) => {
      if (options.failWrite) throw options.failWrite;
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("draft storage", () => {
  it("saves and loads a draft", () => {
    vi.stubGlobal("localStorage", fakeStorage());
    expect(loadDraft()).toEqual({ status: "empty" });

    expect(saveDraft(sampleResume)).toEqual({ ok: true });
    const loaded = loadDraft();
    expect(loaded.status).toBe("loaded");
    if (loaded.status !== "loaded") return;
    expect(loaded.decoded.resume).toEqual(sampleResume);
  });

  it("keeps unreadable stored data available for download", () => {
    const storage = fakeStorage();
    storage.setItem(STORAGE_KEY, "definitely not json");
    vi.stubGlobal("localStorage", storage);

    const loaded = loadDraft();
    expect(loaded.status).toBe("unreadable");
    if (loaded.status !== "unreadable") return;
    expect(loaded.raw).toBe("definitely not json");
    expect(readStoredDraft()).toBe("definitely not json");
  });

  it("reports a full browser storage instead of throwing", () => {
    const full = new Error("full");
    full.name = "QuotaExceededError";
    vi.stubGlobal("localStorage", fakeStorage({ failWrite: full }));

    const result = saveDraft(sampleResume);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.message).toMatch(/storage is full/i);
  });

  it("explains when storage is blocked entirely", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw Object.assign(new Error("denied"), { name: "SecurityError" });
      },
    } as unknown as Storage);

    const loaded = loadDraft();
    expect(loaded.status).toBe("unreadable");
    if (loaded.status !== "unreadable") return;
    expect(loaded.message).toMatch(/blocking local storage/i);
  });

  it("clears the draft", () => {
    vi.stubGlobal("localStorage", fakeStorage());
    saveDraft(sampleResume);
    expect(clearDraft()).toEqual({ ok: true });
    expect(loadDraft()).toEqual({ status: "empty" });
  });
});
