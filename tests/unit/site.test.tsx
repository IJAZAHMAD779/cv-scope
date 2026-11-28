// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { RouterProvider } from "../../src/router";
import { Landing } from "../../src/pages/Landing";
import { NotFound } from "../../src/pages/NotFound";
import { Privacy } from "../../src/pages/Privacy";
import { Terms } from "../../src/pages/Terms";
import { installStageEnvironment } from "./stage-env";

/**
 * The policy pages state facts about this app, so the tests check the facts
 * rather than the wording: who the controller is, how to reach them, how the
 * draft is stored, that hosting logs are disclosed, which law applies, and that
 * no email address has crept in (the agreed contact route is GitHub only).
 */
const CONTACT = "https://github.com/IJAZAHMAD779";

function renderPage(node: ReactElement) {
  return render(<RouterProvider>{node}</RouterProvider>);
}

afterEach(cleanup);

describe("privacy policy", () => {
  it("names the controller, the host and the effective date", () => {
    renderPage(<Privacy />);

    expect(screen.getByRole("heading", { level: 1, name: /privacy policy/i })).toBeTruthy();
    const text = document.body.textContent ?? "";
    expect(text).toContain("IJAZ AHMAD");
    expect(text).toContain("28 November 2026");
    expect(text).toContain("Vercel");
  });

  it("says how the draft is stored and what happens to it", () => {
    renderPage(<Privacy />);
    const text = document.body.textContent ?? "";

    expect(screen.getByText(/resume-generator\/draft/)).toBeTruthy();
    expect(text).toMatch(/local stor/i);
    expect(text).toMatch(/no server-side database/i);
    expect(text).toMatch(/no requests to analytics services/i);
  });

  it("discloses the host's request logs without claiming to see resume content", () => {
    renderPage(<Privacy />);
    const text = document.body.textContent ?? "";

    expect(text).toMatch(/IP address/i);
    expect(text).toMatch(/request\s+logs|logs/i);
    expect(text).toMatch(/never sent to the server/i);
  });

  it("offers only the GitHub contact route", () => {
    renderPage(<Privacy />);
    const link = screen.getAllByRole("link", { name: "github.com/IJAZAHMAD779" })[0];
    expect(link?.getAttribute("href")).toBe(CONTACT);
    expect(document.body.innerHTML).not.toMatch(/mailto:/i);
    expect(document.body.textContent ?? "").not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
  });
});

describe("terms of service", () => {
  it("names the operator, the date and the governing law", () => {
    renderPage(<Terms />);

    expect(screen.getByRole("heading", { level: 1, name: /terms of service/i })).toBeTruthy();
    const text = document.body.textContent ?? "";
    expect(text).toContain("IJAZ AHMAD");
    expect(text).toContain("28 November 2026");
    expect(text).toMatch(/governed by the laws of\s*Pakistan/i);
    // The forum is still an open decision: no court, city or province is named.
    expect(text).not.toMatch(/punjab/i);
  });

  it("does not promise ATS compatibility and keeps the user's content theirs", () => {
    renderPage(<Terms />);
    const text = document.body.textContent ?? "";

    expect(text).toMatch(/no tool can guarantee that an applicant tracking system/i);
    expect(text).toMatch(/You keep all rights/i);
    expect(text).not.toMatch(/guaranteed ATS|ATS-proof|100% ATS/i);
  });

  it("links the legal pages to each other and keeps the GitHub contact", () => {
    renderPage(<Terms />);
    const privacy = screen.getAllByRole("link", { name: "privacy policy" })[0];
    expect(privacy?.getAttribute("href")).toBe("/privacy");
    expect(screen.getAllByRole("link", { name: "github.com/IJAZAHMAD779" })[0]?.getAttribute("href")).toBe(CONTACT);

    cleanup();
    renderPage(<Privacy />);
    expect(screen.getAllByRole("link", { name: "terms of service" })[0]?.getAttribute("href")).toBe("/terms");
  });
});

describe("not found page", () => {
  it("explains the 404 and offers the two real pages", () => {
    renderPage(<NotFound />);

    expect(screen.getByRole("heading", { level: 1, name: /not part of CV Scope/i })).toBeTruthy();
    expect(document.body.textContent ?? "").toContain("404");
    expect(screen.getByRole("link", { name: /overview/i }).getAttribute("href")).toBe("/");
    expect(screen.getByRole("link", { name: /open the editor/i }).getAttribute("href")).toBe("/app");
  });
});

describe("landing page", () => {
  let restore: () => void;
  beforeEach(() => {
    restore = installStageEnvironment();
  });
  afterEach(() => restore());

  it("has one heading, one primary action and no invented proof", () => {
    renderPage(<Landing />);

    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Open the editor" }).length).toBeGreaterThan(0);

    const text = (document.body.textContent ?? "").toLowerCase();
    expect(text).not.toMatch(/trusted by|\d+\s+(users|resumes)|★|⭐/);
    expect(text).not.toMatch(/guaranteed ats|ats-proof|100% ats/);
    // The product name is CV Scope; the repository's old title is not copy.
    expect(text).not.toContain("resume generator");
  });

  it("names the three templates and their licences, and links the legal pages", () => {
    renderPage(<Landing />);
    const text = document.body.textContent ?? "";

    for (const name of ["FAANGPath Simple", "Engineering Resumes", "Classic"]) {
      expect(text, name).toContain(name);
    }
    expect(text).toContain("CC BY 4.0");
    expect(screen.getAllByRole("link", { name: "Privacy policy" })[0]?.getAttribute("href")).toBe("/privacy");
    expect(screen.getAllByRole("link", { name: "Terms of service" })[0]?.getAttribute("href")).toBe("/terms");
  });

  it("says where the draft lives and that no ATS is promised", () => {
    renderPage(<Landing />);
    const text = document.body.textContent ?? "";

    expect(text).toMatch(/local storage/i);
    expect(text).toMatch(/no ATS promise/i);
  });
});
