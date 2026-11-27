import { describe, expect, it } from "vitest";
import { composite, contrastRatio, parseColour, textContrast, toSrgb } from "./colour";

/**
 * The contrast audit in `tests/e2e/accessibility.spec.ts` is only as trustworthy
 * as this module, and it cannot be run in this sandbox (no browser binaries), so
 * the maths is pinned down here against values computed by hand and against
 * colours whose sRGB equivalents are known.
 */

describe("parseColour", () => {
  it("reads hex in every length", () => {
    expect(parseColour("#fff")).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColour("#475569")).toEqual({ r: 71, g: 85, b: 105, a: 1 });
    expect(parseColour("#47556980")?.a).toBeCloseTo(0.502, 3);
    expect(parseColour("#00000000")).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it("reads rgb and rgba, with commas or spaces", () => {
    expect(parseColour("rgb(71, 85, 105)")).toEqual({ r: 71, g: 85, b: 105, a: 1 });
    expect(parseColour("rgb(71 85 105 / 0.5)")).toMatchObject({ r: 71, g: 85, b: 105, a: 0.5 });
    expect(parseColour("rgba(255, 255, 255, 0.25)")).toMatchObject({ a: 0.25 });
  });

  it("reads hsl", () => {
    expect(toSrgb(parseColour("hsl(0 100% 50%)")!)).toMatchObject({ r: 255, g: 0, b: 0 });
    expect(toSrgb(parseColour("hsl(120, 100%, 25%)")!)).toMatchObject({ r: 0, g: 128, b: 0 });
  });

  it("converts the oklch colours Tailwind v4 writes to the sRGB values they came from", () => {
    // --color-slate-600: oklch(44.6% 0.043 257.281) is #475569.
    // Tailwind's own numbers are rounded, so allow a few units of drift.
    const slate600 = toSrgb(parseColour("oklch(0.446 0.043 257.281)")!);
    expect(Math.abs(slate600.r - 71)).toBeLessThanOrEqual(3);
    expect(Math.abs(slate600.g - 85)).toBeLessThanOrEqual(3);
    expect(Math.abs(slate600.b - 105)).toBeLessThanOrEqual(3);

    // --color-slate-100: oklch(96.8% 0.007 247.896) is #f1f5f9.
    const slate100 = toSrgb(parseColour("oklch(96.8% 0.007 247.896)")!);
    expect(Math.abs(slate100.r - 241)).toBeLessThanOrEqual(2);
    expect(Math.abs(slate100.g - 245)).toBeLessThanOrEqual(2);
    expect(Math.abs(slate100.b - 249)).toBeLessThanOrEqual(2);

    // Percentages and degrees are accepted too.
    expect(toSrgb(parseColour("oklch(96.8% 0.007 247.896deg)")!).r).toBe(slate100.r);
  });

  it("converts oklab and display-p3", () => {
    // The oklab form of #475569, computed from the forward transform.
    const slate600 = toSrgb(parseColour("oklab(0.44553 -0.00824 -0.03653)")!);
    expect(Math.abs(slate600.r - 71)).toBeLessThanOrEqual(3);
    expect(Math.abs(slate600.b - 105)).toBeLessThanOrEqual(3);
    const red = toSrgb(parseColour("color(display-p3 1 0 0)")!);
    expect(red.r).toBe(255);
    expect(red.g).toBeLessThan(20);
    expect(red.b).toBeLessThan(20);
  });

  it("returns null for anything it does not understand", () => {
    expect(parseColour("not-a-colour")).toBeNull();
    expect(parseColour("")).toBeNull();
    expect(parseColour("12px")).toBeNull();
  });
});

describe("contrastRatio", () => {
  it("matches the WCAG reference points", () => {
    const black = parseColour("#000")!;
    const white = parseColour("#fff")!;
    expect(contrastRatio(black, white)).toBeCloseTo(21, 5);
    expect(contrastRatio(white, white)).toBeCloseTo(1, 5);
  });

  it("agrees with the published ratio for slate-600 on white", () => {
    // #475569 on #ffffff is 7.58:1 (WebAIM's calculator agrees).
    expect(contrastRatio(parseColour("#475569")!, parseColour("#fff")!)).toBeCloseTo(7.58, 2);
  });

  it("agrees with the published ratio for slate-500 on white, the colour that failed", () => {
    // #64748b on #ffffff is 4.76:1, but only ~4.3:1 on the slate-100 page.
    const slate500 = parseColour("#64748b")!;
    expect(contrastRatio(slate500, parseColour("#fff")!)).toBeCloseTo(4.76, 2);
    expect(contrastRatio(slate500, parseColour("#f1f5f9")!)).toBeLessThan(4.5);
  });
});

describe("composite", () => {
  it("blends a translucent layer over an opaque one", () => {
    const blended = composite(parseColour("#ffffff")!, parseColour("rgba(0, 0, 0, 0.5)")!);
    expect(blended.a).toBe(1);
    expect(blended.r).toBeCloseTo(127.5, 1);
  });

  it("keeps the lower layer when the upper one is transparent", () => {
    const blended = composite(parseColour("#f1f5f9")!, parseColour("transparent")!);
    expect(toSrgb(blended)).toMatchObject({ r: 241, g: 245, b: 249, a: 1 });
  });
});

describe("textContrast", () => {
  it("composites the whole background stack, outermost first", () => {
    // slate-600 text on a white card sitting on the slate-100 page.
    const result = textContrast("#475569", ["rgb(255, 255, 255)", "rgb(241, 245, 249)", "rgba(0, 0, 0, 0)"]);
    expect(result.ratio).toBeCloseTo(7.58, 2);
  });

  it("notices translucent backgrounds instead of pretending they are opaque", () => {
    const onWhite = textContrast("#475569", ["rgb(255, 255, 255)"]);
    const onDarkVeil = textContrast("#475569", ["rgba(0, 0, 0, 0.4)", "rgb(255, 255, 255)"]);
    expect(onDarkVeil.ratio).toBeLessThan(onWhite.ratio ?? 0);
  });

  it("reports colours it cannot read rather than skipping them", () => {
    const unknownSpace = textContrast("#475569", ["color(some-new-space 1 2 3)"]);
    expect(unknownSpace.unparsed).toEqual(["color(some-new-space 1 2 3)"]);

    const unreadable = textContrast("#475569", ["blurple"]);
    expect(unreadable.unparsed).toEqual(["blurple"]);
    expect(textContrast("blurple", []).ratio).toBeNull();
  });
});
