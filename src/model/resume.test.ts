import { describe, expect, it } from "vitest";
import {
  createEmptyResume,
  isSafeUrl,
  normalizeUrl,
  parseResume,
  resumeSchema,
  serializeResume,
} from "./resume";
import { sampleResume } from "./sample";

describe("normalizeUrl", () => {
  it("adds https to bare domains and keeps explicit schemes", () => {
    expect(normalizeUrl("example.com")).toBe("https://example.com");
    expect(normalizeUrl("  https://example.com/a  ")).toBe("https://example.com/a");
    expect(normalizeUrl("mailto:me@example.com")).toBe("mailto:me@example.com");
    expect(normalizeUrl("   ")).toBe("");
  });
});

describe("isSafeUrl", () => {
  it("accepts http, https and mailto", () => {
    expect(isSafeUrl("https://example.com")).toBe(true);
    expect(isSafeUrl("http://example.com")).toBe(true);
    expect(isSafeUrl("mailto:me@example.com")).toBe(true);
    expect(isSafeUrl("example.com")).toBe(true);
  });

  it("rejects every other scheme", () => {
    for (const url of [
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "file:///etc/passwd",
      "vbscript:msgbox",
      "JaVaScRiPt:alert(1)",
    ]) {
      expect(isSafeUrl(url), url).toBe(false);
    }
  });
});

describe("parseResume", () => {
  it("accepts the sample resume", () => {
    expect(parseResume(sampleResume).basics.name).toBe("Alex Rivera");
  });

  it("normalises links on the way in", () => {
    const parsed = parseResume({
      ...createEmptyResume(),
      basics: { ...createEmptyResume().basics, links: [{ id: "l1", label: "GitHub", url: "github.com/x" }] },
    });
    expect(parsed.basics.links[0]?.url).toBe("https://github.com/x");
  });

  it("rejects unsafe links and over-long text", () => {
    expect(() =>
      parseResume({
        ...createEmptyResume(),
        basics: {
          ...createEmptyResume().basics,
          links: [{ id: "l1", label: "bad", url: "javascript:alert(1)" }],
        },
      }),
    ).toThrow(/http, https and mailto/);

    expect(() => parseResume({ ...createEmptyResume(), summary: "x".repeat(2001) })).toThrow(/summary/);
  });

  it("reports the path of the first problem", () => {
    expect(() => parseResume({ ...createEmptyResume(), basics: { name: "" } })).toThrow(/basics/);
  });
});

describe("serializeResume", () => {
  it("re-validates before serialising", () => {
    const unsafe = {
      ...sampleResume,
      basics: { ...sampleResume.basics, links: [{ id: "l1", label: "x", url: "javascript:alert(1)" }] },
    } as unknown as typeof sampleResume;
    expect(() => serializeResume(unsafe)).toThrow(resumeSchema.description ?? /http, https and mailto/);
    expect(JSON.parse(serializeResume(sampleResume)).basics.name).toBe("Alex Rivera");
  });
});
