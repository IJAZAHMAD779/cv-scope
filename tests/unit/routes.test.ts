import { describe, expect, it } from "vitest";
import { SITE_ROUTES, matchRoute, normalizePath } from "../../src/router";

/**
 * The router is the client half of the routing contract. The server half —
 * which paths get rewritten to the shell, and what happens to everything else —
 * is asserted in `vercel.test.ts`.
 */
describe("normalizePath", () => {
  it("treats the root and trailing slashes consistently", () => {
    expect(normalizePath("")).toBe("/");
    expect(normalizePath("/")).toBe("/");
    expect(normalizePath("///")).toBe("/");
    expect(normalizePath("/app/")).toBe("/app");
    expect(normalizePath("/app//")).toBe("/app");
    expect(normalizePath("app")).toBe("/app");
  });

  it("leaves nested paths alone", () => {
    expect(normalizePath("/app/settings/")).toBe("/app/settings");
  });
});

describe("matchRoute", () => {
  it("returns each route the site owns", () => {
    for (const route of SITE_ROUTES) {
      expect(matchRoute(route)).toBe(route);
    }
  });

  it("accepts a trailing slash for pages other than the root", () => {
    expect(matchRoute("/app/")).toBe("/app");
    expect(matchRoute("/privacy/")).toBe("/privacy");
    expect(matchRoute("/terms/")).toBe("/terms");
  });

  it("gives unknown paths no route, so they render the 404 page", () => {
    for (const path of ["/api/analyze", "/nonsense", "/app/settings", "/Privacy", "/app/analyze"]) {
      expect(matchRoute(path), path).toBeNull();
    }
  });

  it("owns exactly the four documented paths", () => {
    expect([...SITE_ROUTES]).toEqual(["/", "/app", "/privacy", "/terms"]);
  });
});
