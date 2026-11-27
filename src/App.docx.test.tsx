// @vitest-environment jsdom
/**
 * The DOCX export's failure path.
 *
 * The writer is mocked here so a failure is reproducible: the real one only
 * fails when a chunk cannot be fetched, which cannot be provoked in a unit test.
 * Everything else about the export (content, order, links) is covered by
 * src/docx/*.test.ts and by the real export in App.test.tsx.
 */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createDocxBlob: vi.fn(),
  resetDocxLibrary: vi.fn(),
}));

vi.mock("./docx/export", () => ({
  createDocxBlob: mocks.createDocxBlob,
  resetDocxLibrary: mocks.resetDocxLibrary,
  DOCX_STAGE_LABELS: {
    loading: "Loading the DOCX writer…",
    building: "Writing the document…",
    packing: "Packing the file…",
  },
}));

vi.mock("./typst/browser", () => ({
  getEngine: vi.fn(async () => ({
    toSvg: async () => ({ svg: "<svg></svg>", durationMs: 1 }),
    toPdf: async () => new Uint8Array([1]),
  })),
  resetEngine: vi.fn(),
}));

import App from "./App";

/** Captures downloads without letting jsdom try to navigate. */
function captureDownloads(): Blob[] {
  const blobs: Blob[] = [];
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    writable: true,
    value: (blob: Blob) => {
      blobs.push(blob);
      return "blob:test";
    },
  });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: () => {} });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  return blobs;
}

const downloadButton = () => screen.getByTestId("download-docx") as HTMLButtonElement;

beforeEach(() => {
  localStorage.clear();
  mocks.createDocxBlob.mockReset();
  mocks.resetDocxLibrary.mockReset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("DOCX export progress", () => {
  it("reports the stage it is in and disables the button while it works", async () => {
    const user = userEvent.setup();
    captureDownloads();

    let finish!: (blob: Blob) => void;
    mocks.createDocxBlob.mockImplementationOnce(
      (_resume: unknown, options: { onProgress?: (stage: string) => void }) => {
        options.onProgress?.("building");
        return new Promise<Blob>((resolve) => {
          finish = resolve;
        });
      },
    );

    render(<App />);
    await user.click(downloadButton());

    await waitFor(() => expect(screen.getByTestId("docx-status").textContent).toBe("Writing the document…"));
    expect(downloadButton().disabled).toBe(true);
    expect(downloadButton().textContent).toBe("Preparing DOCX…");

    finish(new Blob(["PK"]));

    await waitFor(() => expect(screen.queryByTestId("docx-status")).toBeNull());
    expect(downloadButton().disabled).toBe(false);
  });

  it("forwards every stage the exporter reports, in order", async () => {
    const user = userEvent.setup();
    captureDownloads();

    const stages: string[] = [];
    mocks.createDocxBlob.mockImplementationOnce(
      (_resume: unknown, options: { onProgress?: (stage: string) => void }) => {
        options.onProgress?.("loading");
        stages.push("loading");
        options.onProgress?.("building");
        stages.push("building");
        options.onProgress?.("packing");
        stages.push("packing");
        return Promise.resolve(new Blob(["PK"]));
      },
    );

    render(<App />);
    await user.click(downloadButton());

    await waitFor(() => expect(stages).toEqual(["loading", "building", "packing"]));
    await waitFor(() => expect(screen.queryByTestId("docx-status")).toBeNull());
  });
});

describe("DOCX export failure", () => {
  it("explains the failure, keeps the resume, and retries", async () => {
    const user = userEvent.setup();
    const blobs = captureDownloads();

    mocks.createDocxBlob.mockRejectedValueOnce(new Error("Failed to load the DOCX writer."));

    render(<App />);
    await user.click(downloadButton());

    const error = await screen.findByTestId("docx-error");
    expect(error.textContent).toContain("The DOCX could not be created:");
    expect(error.textContent).toContain("Failed to load the DOCX writer.");
    // Nothing was saved and nothing was lost.
    expect(blobs).toHaveLength(0);
    expect((screen.getByLabelText("Full name") as HTMLInputElement).value).toBe("Alex Rivera");

    // The retry must clear the cached loader, or a chunk that failed once would
    // never be requested again.
    mocks.createDocxBlob.mockResolvedValueOnce(new Blob(["PK"], { type: "application/vnd.openxmlformats" }));
    await user.click(screen.getByRole("button", { name: "Try again" }));

    await waitFor(() => expect(screen.queryByTestId("docx-error")).toBeNull());
    expect(mocks.resetDocxLibrary).toHaveBeenCalled();
    expect(mocks.createDocxBlob).toHaveBeenCalledTimes(2);
    expect(blobs).toHaveLength(1);
  });
});
