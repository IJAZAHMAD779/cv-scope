// @vitest-environment jsdom
/**
 * The browser wiring, with the real Typst engine.
 *
 * `browser.ts` is left untouched: only `fetch` is pointed at the files on disk,
 * so a wrong URL, a broken base path or a progress bug shows up here. This is
 * the closest check to the end-to-end tests that can run without a browser.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import App from "./App";

const root = process.cwd();

/** Every URL the app asked for during this file's tests. */
const requests: string[] = [];

beforeAll(() => {
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url = String(input);
    requests.push(url);
    const file = url.startsWith("/fonts/")
      ? join(root, "public", url)
      : url.startsWith("/typst/")
        ? join(root, "public", url)
        : null;
    if (!file) return new Response("not found", { status: 404 });
    const bytes = readFileSync(file);
    return new Response(bytes, {
      status: 200,
      headers: { "content-length": String(bytes.byteLength) },
    });
  });
});

afterEach(() => {
  localStorage.clear();
});

describe("App with the real engine", () => {
  it("compiles the sample resume to an SVG preview", async () => {
    render(<App />);

    await waitFor(() => expect(document.querySelector(".resume-preview svg")).toBeTruthy(), {
      timeout: 30_000,
    });

    const svg = document.querySelector(".resume-preview svg")!;
    // Real Typst output: the sample name and a section heading are in the text.
    expect(svg.textContent).toContain("ALEX RIVERA");
    expect(svg.textContent).toContain("EXPERIENCE");
    // Vector output: paths for the section rules, not a raster image.
    expect(svg.querySelectorAll("path").length).toBeGreaterThan(0);

    // The SVG ships an inline stylesheet, which is why the E2E specs strip it
    // before asserting on text order.
    expect(svg.querySelector("style")).toBeTruthy();
    const textOnly = svg.cloneNode(true) as Element;
    textOnly.querySelectorAll("style").forEach((node) => node.remove());
    expect(textOnly.textContent).toContain("ALEX RIVERA");
    expect(textOnly.textContent).not.toContain("pointer-events");
    expect(screen.queryByText(/could not be rendered/)).toBeNull();
  }, 40_000);

  it("sends nothing over the network while the user edits", async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() => expect(document.querySelector(".resume-preview svg")).toBeTruthy(), {
      timeout: 30_000,
    });

    // The engine and the fonts are fetched once, from our own origin.
    expect(requests.length).toBeGreaterThan(0);
    for (const url of requests) {
      expect(url, url).toMatch(/^\/(typst|fonts|assets)\//);
    }

    const before = requests.length;
    await user.clear(screen.getByLabelText("Full name"));
    await user.type(screen.getByLabelText("Full name"), "Private Person");
    await waitFor(
      () => expect(document.querySelector(".resume-preview svg")?.textContent).toContain("PRIVATE PERSON"),
      { timeout: 20_000 },
    );

    // Recompiling is entirely in memory: not one further request.
    expect(requests.length).toBe(before);
  }, 60_000);

  it("recompiles the real preview when a field changes", async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() => expect(document.querySelector(".resume-preview svg")).toBeTruthy(), {
      timeout: 30_000,
    });

    await user.clear(screen.getByLabelText("Full name"));
    await user.type(screen.getByLabelText("Full name"), "Grace Hopper");

    await waitFor(
      () => {
        const svg = document.querySelector(".resume-preview svg");
        expect(svg?.textContent).toContain("GRACE HOPPER");
      },
      { timeout: 20_000 },
    );
  }, 60_000);
});
