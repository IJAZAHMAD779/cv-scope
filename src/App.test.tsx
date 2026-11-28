// @vitest-environment jsdom
/**
 * Integration tests for the editor shell.
 *
 * The Typst engine is stubbed here — the real one is exercised in
 * engine.test.ts — so these tests focus on the wiring: typing, debounced
 * compilation, autosave, validation and the destructive actions.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { STORAGE_KEY } from "./storage/local";
import { decodeResume } from "./model/draft";
import { unzipSync } from "fflate";

/** Fake engine: echoes the resume name into the "SVG" so we can see updates. */
const toSvg = vi.fn(async (_source: string, json: string) => {
  const resume = JSON.parse(json) as { basics: { name: string; email: string } };
  return {
    svg: `<svg class="typst-doc" data-testid="typst-svg"><text>${resume.basics.name}</text></svg>`,
    durationMs: 1,
  };
});
const toPdf = vi.fn(async () => new Uint8Array([37, 80, 68, 70]));

vi.mock("./typst/browser", () => ({
  getEngine: vi.fn(async () => ({ toSvg, toPdf })),
  resetEngine: vi.fn(),
}));

beforeEach(() => {
  localStorage.clear();
  toSvg.mockClear();
  toPdf.mockClear();
});

afterEach(() => {
  cleanup();
});

const nameInput = () => screen.getByLabelText("Full name") as HTMLInputElement;

describe("editor", () => {
  it("starts from the sample resume and renders a preview", async () => {
    render(<App />);
    expect(nameInput().value).toBe("Alex Rivera");
    // Hooks the Playwright specs rely on, so they cannot go missing silently.
    expect(screen.getByTestId("save-status")).toBeTruthy();
    expect(screen.getByTestId("preview-status")).toBeTruthy();
    expect(screen.getByTestId("sample-badge")).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId("typst-svg")).toBeTruthy(), { timeout: 3_000 });
  });

  it("labels the sample data and offers a blank start", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByTestId("sample-badge")).toBeTruthy();
    expect(screen.getByTestId("sample-banner")).toBeTruthy();

    await user.click(screen.getByText("Start blank"));

    expect(nameInput().value).toBe("");
    expect(screen.queryByTestId("sample-badge")).toBeNull();
    expect(screen.queryByTestId("sample-banner")).toBeNull();

    // The blank resume is saved, so a reload stays blank instead of restoring
    // the sample.
    await waitFor(
      () => {
        const decoded = decodeResume(localStorage.getItem(STORAGE_KEY) ?? "");
        expect(decoded.ok && decoded.resume.basics.name).toBe("");
      },
      { timeout: 3_000 },
    );
  });

  it("stops calling it sample data once a field changes", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(nameInput(), "!");
    expect(screen.queryByTestId("sample-banner")).toBeNull();
    expect(screen.queryByTestId("sample-badge")).toBeNull();
  });

  it("can hide the sample notice without changing anything", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByText("Keep the sample"));
    expect(screen.queryByTestId("sample-banner")).toBeNull();
    // The resume is untouched, so the badge stays.
    expect(screen.getByTestId("sample-badge")).toBeTruthy();
    expect(nameInput().value).toBe("Alex Rivera");
  });

  it("saves automatically while typing", async () => {
    const user = userEvent.setup();
    render(<App />);

    const input = nameInput();
    await user.clear(input);
    await user.type(input, "Grace Hopper");

    await waitFor(
      () => {
        const stored = localStorage.getItem(STORAGE_KEY);
        expect(stored).toBeTruthy();
        const decoded = decodeResume(stored!);
        expect(decoded.ok && decoded.resume.basics.name).toBe("Grace Hopper");
      },
      { timeout: 3_000 },
    );
    expect(screen.getByText("Saved")).toBeTruthy();
  });

  it("saves immediately when the page is hidden", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.clear(nameInput());
    await user.type(nameInput(), "Flush Person");

    // The debounced save has not necessarily run yet; hiding the page must not
    // lose the edit.
    window.dispatchEvent(new Event("pagehide"));

    const decoded = decodeResume(localStorage.getItem(STORAGE_KEY) ?? "");
    expect(decoded.ok && decoded.resume.basics.name).toBe("Flush Person");
  });

  it("adds an experience entry and shows it in the preview", async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() => expect(screen.getByTestId("typst-svg")).toBeTruthy(), { timeout: 3_000 });

    const before = screen.getAllByLabelText("Role").length;
    await user.click(screen.getAllByText("+ Add experience")[0]!);
    expect(screen.getAllByLabelText("Role")).toHaveLength(before + 1);

    const roles = screen.getAllByLabelText("Role");
    await user.type(roles.at(-1)!, "Staff Engineer");
    await waitFor(
      () => {
        const stored = localStorage.getItem(STORAGE_KEY);
        const decoded = decodeResume(stored ?? "");
        expect(decoded.ok && decoded.resume.experience.at(-1)?.title).toBe("Staff Engineer");
      },
      { timeout: 3_000 },
    );
  });

  it("keeps the last good preview and explains an invalid link", async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() => expect(screen.getByTestId("typst-svg")).toBeTruthy(), { timeout: 3_000 });

    const urlInput = screen.getAllByLabelText("URL")[0]!;
    await user.clear(urlInput);
    await user.type(urlInput, "javascript:alert(1)");

    await waitFor(() => expect(screen.getByText(/Preview paused/)).toBeTruthy(), { timeout: 3_000 });
    // The last good render is still on screen.
    expect(screen.getByTestId("typst-svg")).toBeTruthy();
    const alerts = screen.getAllByRole("alert").map((node) => node.textContent ?? "");
    expect(alerts.some((text) => /http, https and mailto/.test(text))).toBe(true);

    // And the draft is still saved, so nothing is lost.
    await waitFor(
      () => {
        const decoded = decodeResume(localStorage.getItem(STORAGE_KEY) ?? "");
        expect(decoded.ok && decoded.resume.basics.links[0]?.url).toBe("javascript:alert(1)");
      },
      { timeout: 3_000 },
    );
  });

  it("moves a section and reorders the resume", async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() => expect(screen.getByTestId("typst-svg")).toBeTruthy(), { timeout: 3_000 });

    await user.click(screen.getAllByLabelText("Move section Experience up")[0]!);

    await waitFor(
      () => {
        const decoded = decodeResume(localStorage.getItem(STORAGE_KEY) ?? "");
        const order = decoded.ok ? decoded.resume.sectionOrder : [];
        expect(order.indexOf("experience")).toBeLessThan(order.indexOf("skills"));
      },
      { timeout: 3_000 },
    );
  });

  it("adds and deletes a custom section", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByText("+ Add custom section"));
    const heading = screen.getByText(/Custom section: New section/);
    const card = heading.closest("section") as HTMLElement;
    expect(card).toBeTruthy();

    await user.click(within(card).getByText("Delete section"));
    expect(screen.queryByText(/Custom section: New section/)).toBeNull();
    // Deletions offer an undo.
    expect(screen.getByText(/Deleted the “New section” section/)).toBeTruthy();
    await user.click(screen.getByText("Undo"));
    expect(screen.getByText(/Custom section: New section/)).toBeTruthy();
  });

  it("never lets an older compile replace a newer one", async () => {
    const user = userEvent.setup();
    const original = toSvg.getMockImplementation()!;
    toSvg.mockImplementation(async (_source: string, json: string) => {
      const name = (JSON.parse(json) as { basics: { name: string } }).basics.name;
      // "Slow" takes far longer than the newer render that follows it.
      await new Promise((resolve) => setTimeout(resolve, name.includes("Slow") ? 600 : 10));
      return { svg: `<svg data-testid="typst-svg"><text>${name}</text></svg>`, durationMs: 1 };
    });

    try {
      render(<App />);
      await waitFor(() => expect(screen.getByTestId("typst-svg")).toBeTruthy(), { timeout: 3_000 });

      const input = nameInput();
      await user.clear(input);
      await user.type(input, "Slow");
      // Let the debounce fire so the slow compile is already running.
      await new Promise((resolve) => setTimeout(resolve, 500));

      await user.clear(input);
      await user.type(input, "Fast");

      await waitFor(() => expect(screen.getByTestId("typst-svg").textContent).toContain("Fast"), {
        timeout: 3_000,
      });

      // Give the stale compile plenty of time to land; it must be ignored.
      await new Promise((resolve) => setTimeout(resolve, 900));
      expect(screen.getByTestId("typst-svg").textContent).toContain("Fast");
    } finally {
      toSvg.mockImplementation(original);
    }
  });

  it("requires confirmation before clearing data", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByText("Clear all data"));
    expect(nameInput().value).toBe("Alex Rivera");

    const confirm = screen.getByRole("group", { name: "Confirm clear" });
    await user.click(within(confirm).getByText("Cancel"));
    expect(nameInput().value).toBe("Alex Rivera");

    await user.click(screen.getByText("Clear all data"));
    const confirmAgain = screen.getByRole("group", { name: "Confirm clear" });
    await user.click(within(confirmAgain).getByText("Delete everything"));

    expect(nameInput().value).toBe("");
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("restores a backup only after confirming", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);

    const backup = JSON.stringify({
      app: "resume-generator",
      format: 1,
      savedAt: new Date().toISOString(),
      resume: { ...JSON.parse(JSON.stringify(sampleForTest)), basics: { ...sampleForTest.basics, name: "Restored Person" } },
    });

    const file = new File([backup], "backup.json", { type: "application/json" });
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });

    const confirm = await screen.findByRole("group", { name: "Confirm restore" });
    expect(nameInput().value).toBe("Alex Rivera");

    await user.click(within(confirm).getByText("Replace resume"));
    await waitFor(() => expect(nameInput().value).toBe("Restored Person"));
  });

  it("ignores a backup file that is not a resume", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);

    const file = new File(['{"hello":"world"}'], "notes.json", { type: "application/json" });
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() =>
      expect(
        screen.getAllByRole("alert").some((node) => /does not contain resume data/.test(node.textContent ?? "")),
      ).toBe(true),
    );
    expect(nameInput().value).toBe("Alex Rivera");
    expect(screen.queryByRole("group", { name: "Confirm restore" })).toBeNull();
  });
});


describe("PDF template switching", () => {
  const picker = () => screen.getByTestId("template-picker");
  const engineeringRadio = () => screen.getByTestId("template-engineeringresumes") as HTMLInputElement;
  const faangpathRadio = () => screen.getByTestId("template-faangpath") as HTMLInputElement;
  const classicRadio = () => screen.getByTestId("template-classic") as HTMLInputElement;

  it("offers all three templates and starts on FAANGPath", async () => {
    render(<App />);
    expect(faangpathRadio().checked).toBe(true);
    expect(engineeringRadio().checked).toBe(false);
    expect(classicRadio().checked).toBe(false);
    expect(picker().textContent).toContain("FAANGPath Simple");
    expect(picker().textContent).toContain("Engineering Resumes");
    expect(picker().textContent).toContain("Classic");
    // The picker is a real radio group, reachable by keyboard.
    const group = screen.getByRole("group", { name: "PDF template" });
    expect(within(group).getAllByRole("radio")).toHaveLength(3);
    // The DOCX caveat is stated where the choice is made.
    expect(picker().textContent).toMatch(/DOCX.*same/i);
    await waitFor(() => expect(screen.getByTestId("typst-svg")).toBeTruthy(), { timeout: 3_000 });
  });

  it("switches the preview without changing a single field", async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() => expect(screen.getByTestId("typst-svg")).toBeTruthy(), { timeout: 3_000 });

    const before = nameInput().value;

    await user.click(engineeringRadio());

    expect(engineeringRadio().checked).toBe(true);
    // Not one character of the resume changed.
    expect(nameInput().value).toBe(before);
    // Content is untouched, so it is still labelled as the sample data.
    expect(screen.getByTestId("sample-badge")).toBeTruthy();
    // The credit line and the footer follow the selection.
    expect(screen.getByTestId("template-credit").textContent).toContain("RenderCV");
  });

  it("switches to Classic and to Engineering Resumes and back without touching the form", async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() => expect(screen.getByTestId("typst-svg")).toBeTruthy(), { timeout: 3_000 });

    const name = nameInput().value;
    const email = (screen.getByLabelText("Email") as HTMLInputElement).value;

    for (const radio of [classicRadio, engineeringRadio, faangpathRadio]) {
      await user.click(radio());
      expect(radio().checked).toBe(true);
      expect(nameInput().value).toBe(name);
      expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe(email);
      expect(screen.getByTestId("sample-badge")).toBeTruthy();
      await waitFor(() => expect(screen.getByTestId("typst-svg")).toBeTruthy(), { timeout: 3_000 });
    }

    // The credit line names the theme behind whichever template is selected.
    await user.click(classicRadio());
    expect(screen.getByTestId("template-credit").textContent).toContain("RenderCV");
  });

  it("saves the choice and reopens with it", async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() => expect(screen.getByTestId("typst-svg")).toBeTruthy(), { timeout: 3_000 });

    await user.click(engineeringRadio());

    await waitFor(() => {
      const stored = localStorage.getItem(STORAGE_KEY);
      expect(stored).toBeTruthy();
      const decoded = decodeResume(stored!);
      expect(decoded.ok && decoded.resume.template).toBe("engineeringresumes");
    });

    cleanup();
    render(<App />);
    expect(engineeringRadio().checked).toBe(true);
    expect(nameInput().value).toBe("Alex Rivera");
  });

  it("saves and reopens the Classic choice like the others", async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() => expect(screen.getByTestId("typst-svg")).toBeTruthy(), { timeout: 3_000 });

    await user.click(classicRadio());

    await waitFor(() => {
      const decoded = decodeResume(localStorage.getItem(STORAGE_KEY)!);
      expect(decoded.ok && decoded.resume.template).toBe("classic");
    });

    cleanup();
    render(<App />);
    expect(classicRadio().checked).toBe(true);
    expect(engineeringRadio().checked).toBe(false);
    expect(nameInput().value).toBe("Alex Rivera");
  });

  it("opens a draft written before templates existed in FAANGPath", async () => {
    const { template: _template, ...older } = JSON.parse(JSON.stringify(sampleForTest)) as Record<string, unknown>;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ app: "resume-generator", format: 1, savedAt: new Date().toISOString(), resume: older }));

    render(<App />);
    expect(faangpathRadio().checked).toBe(true);
    expect(nameInput().value).toBe("Alex Rivera");
    await waitFor(() => expect(screen.getByTestId("typst-svg")).toBeTruthy(), { timeout: 3_000 });
  });

  it("restores an old backup into FAANGPath and a new one into its template", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;

    const older = JSON.stringify({
      app: "resume-generator",
      format: 1,
      savedAt: new Date().toISOString(),
      resume: { ...JSON.parse(JSON.stringify(sampleForTest)), basics: { ...sampleForTest.basics, name: "Older Backup" } },
    });
    fireEvent.change(input, { target: { files: [new File([older], "old.json", { type: "application/json" })] } });
    await user.click(within(await screen.findByRole("group", { name: "Confirm restore" })).getByText("Replace resume"));
    await waitFor(() => expect(nameInput().value).toBe("Older Backup"));
    expect(faangpathRadio().checked).toBe(true);

    const newer = JSON.stringify({
      app: "resume-generator",
      format: 1,
      savedAt: new Date().toISOString(),
      resume: {
        ...JSON.parse(JSON.stringify(sampleForTest)),
        template: "engineeringresumes",
        basics: { ...sampleForTest.basics, name: "Newer Backup" },
      },
    });
    fireEvent.change(input, { target: { files: [new File([newer], "new.json", { type: "application/json" })] } });
    await user.click(within(await screen.findByRole("group", { name: "Confirm restore" })).getByText("Replace resume"));
    await waitFor(() => expect(nameInput().value).toBe("Newer Backup"));
    expect(engineeringRadio().checked).toBe(true);

    const classic = JSON.stringify({
      app: "resume-generator",
      format: 1,
      savedAt: new Date().toISOString(),
      resume: {
        ...JSON.parse(JSON.stringify(sampleForTest)),
        template: "classic",
        basics: { ...sampleForTest.basics, name: "Classic Backup" },
      },
    });
    fireEvent.change(input, { target: { files: [new File([classic], "classic.json", { type: "application/json" })] } });
    await user.click(within(await screen.findByRole("group", { name: "Confirm restore" })).getByText("Replace resume"));
    await waitFor(() => expect(nameInput().value).toBe("Classic Backup"));
    expect(classicRadio().checked).toBe(true);
    expect(engineeringRadio().checked).toBe(false);
  });

  it("never shows the previous template's slow render after a switch", async () => {
    const user = userEvent.setup();
    const original = toSvg.getMockImplementation()!;
    /** The fake engine labels its output with the template it was asked to use. */
    let engineeringDelayMs = 0;
    toSvg.mockImplementation(async (source: string, json: string) => {
      const name = (JSON.parse(json) as { basics: { name: string } }).basics.name;
      const label = source.includes('font: "XCharter"')
        ? "engineeringresumes"
        : source.includes('font: "Source Sans 3"')
          ? "classic"
          : "faangpath";
      const delay = label === "engineeringresumes" ? engineeringDelayMs : 700;
      if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
      return { svg: `<svg data-testid="typst-svg" data-template="${label}"><text>${name}</text></svg>`, durationMs: 1 };
    });

    try {
      render(<App />);
      await waitFor(() => expect(screen.getByTestId("typst-svg")).toBeTruthy(), { timeout: 3_000 });
      // The FAANGPath render below is deliberately slow; keep its result from
      // being visible while the new template compiles.
      engineeringDelayMs = 0;
      await user.click(engineeringRadio());

      // Switching clears the old template's pages immediately.
      expect(screen.queryByTestId("typst-svg")).toBeNull();

      await waitFor(() => expect(screen.getByTestId("typst-svg")).toBeTruthy(), { timeout: 3_000 });
      expect(screen.getByTestId("typst-svg").getAttribute("data-template")).toBe("engineeringresumes");

      // Let any in-flight FAANGPath compile land; it must not take over.
      await new Promise((resolve) => setTimeout(resolve, 900));
      expect(screen.getByTestId("typst-svg").getAttribute("data-template")).toBe("engineeringresumes");
      expect(screen.getByTestId("typst-svg").textContent).toContain("Alex Rivera");
    } finally {
      toSvg.mockImplementation(original);
    }
  });
});


describe("DOCX export", () => {
  /** Captures the blobs the app hands to the browser, and stops navigation. */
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

  /** Reads a blob; this jsdom build has no Blob.arrayBuffer. */
  function bytesOf(blob: Blob): Promise<Uint8Array> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(blob);
    });
  }

  async function documentXml(blob: Blob): Promise<string> {
    const files = unzipSync(await bytesOf(blob));
    const part = files["word/document.xml"];
    if (!part) throw new Error("word/document.xml is missing");
    return new TextDecoder().decode(part);
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("downloads a DOCX of the latest edit, even before the preview catches up", async () => {
    const user = userEvent.setup();
    const blobs = captureDownloads();
    render(<App />);

    await user.clear(nameInput());
    await user.type(nameInput(), "Instant Edit");

    // Deliberately no wait for the debounced preview: the file must still hold
    // the newest keystrokes.
    await user.click(screen.getByTestId("download-docx"));

    await waitFor(() => expect(blobs).toHaveLength(1), { timeout: 15_000 });
    const xml = await documentXml(blobs[0]!);
    expect(xml).toContain("INSTANT EDIT");
    expect(xml).not.toContain("ALEX RIVERA");
  });

  it("refuses a DOCX with an unsafe link, using the PDF's rule", async () => {
    const user = userEvent.setup();
    const blobs = captureDownloads();
    render(<App />);

    const url = screen.getAllByLabelText("URL")[0]!;
    await user.clear(url);
    await user.type(url, "javascript:alert(1)");

    await user.click(screen.getByTestId("download-docx"));

    await waitFor(() =>
      expect(
        screen.getAllByRole("alert").some((node) => /Fix this first:/.test(node.textContent ?? "")),
      ).toBe(true),
    );
    expect(
      screen.getAllByRole("alert").some((node) => /http, https and mailto/.test(node.textContent ?? "")),
    ).toBe(true);
    expect(blobs).toHaveLength(0);
  });

  it("shows the export button as busy and then idle again", async () => {
    const user = userEvent.setup();
    captureDownloads();
    render(<App />);

    await user.click(screen.getByTestId("download-docx"));

    // The button goes back to its idle label and the progress line disappears
    // once the file has been handed to the browser.
    await waitFor(
      () => expect(screen.getByTestId("download-docx").textContent).toBe("Download DOCX"),
      { timeout: 15_000 },
    );
    expect((screen.getByTestId("download-docx") as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByTestId("docx-status")).toBeNull();
  });
});

/** Kept outside the test so the backup fixture is easy to read. */
const sampleForTest = {
  version: 1 as const,
  basics: { name: "Alex Rivera", headline: "", email: "", phone: "", location: "", links: [] },
  summary: "",
  education: [],
  skills: [],
  experience: [],
  projects: [],
  customSections: [],
  sectionOrder: ["summary", "education", "skills", "experience", "projects"],
};
