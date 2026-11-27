/**
 * Colour maths for the accessibility checks, with no DOM dependencies.
 *
 * Browsers hand back computed colours in whatever syntax the style sheet used:
 * Tailwind v4 writes `oklch()`, wider-gamut themes write `color(display-p3 …)`,
 * and hand-written styles use hex or `rgb()`. The contrast check therefore has
 * to understand all of them, and it has to be predictable, so this module is
 * plain functions with unit tests instead of "ask the browser and hope".
 */

export interface Rgba {
  /** 0–255, not clamped to the sRGB gamut until `toSrgb()`. */
  r: number;
  g: number;
  b: number;
  /** 0–1. */
  a: number;
}

const clamp = (value: number, min = 0, max = 1): number => Math.min(max, Math.max(min, value));

/** sRGB transfer function, i.e. gamma-encoded 0–1 to linear light. */
function toLinear(channel: number): number {
  const value = clamp(channel);
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** Inverse of `toLinear`. */
function fromLinear(channel: number): number {
  const value = Math.max(0, channel);
  return value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
}

function hslToRgb(hue: number, saturation: number, lightness: number): [number, number, number] {
  const h = ((hue % 360) + 360) % 360;
  const s = clamp(saturation);
  const l = clamp(lightness);
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

/** Oklab to linear sRGB, the standard formulation (Björn Ottosson). */
function oklabToLinearSrgb(lightness: number, a: number, b: number): [number, number, number] {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** Linear Display-P3 to linear sRGB (CSS Color 4 sample conversions). */
function p3ToLinearSrgb(r: number, g: number, b: number): [number, number, number] {
  return [
    1.2249401 * r - 0.2249404 * g + 0.0000001 * b,
    -0.0420569 * r + 1.0420571 * g - 0.0000002 * b,
    -0.0196376 * r - 0.0786361 * g + 1.0982735 * b,
  ];
}

function fromLinearRgb(triple: [number, number, number]): Rgba {
  return {
    r: fromLinear(triple[0] ?? 0) * 255,
    g: fromLinear(triple[1] ?? 0) * 255,
    b: fromLinear(triple[2] ?? 0) * 255,
    a: 1,
  };
}

const NUMBER = String.raw`-?[\d.]+%?`;

function numberOf(token: string, scale = 1): number {
  const value = token.trim();
  return value.endsWith("%") ? (Number.parseFloat(value) / 100) * scale : Number.parseFloat(value);
}

/**
 * Parses a CSS colour into non-premultiplied sRGB-ish coordinates.
 *
 * Returns `null` for anything it does not understand, so a test fails loudly
 * with the raw string instead of silently "passing" a colour it skipped.
 */
export function parseColour(input: string): Rgba | null {
  const css = input.trim().toLowerCase();
  if (!css) return null;
  if (css === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  if (css === "white") return { r: 255, g: 255, b: 255, a: 1 };
  if (css === "black") return { r: 0, g: 0, b: 0, a: 1 };

  const hex = css.match(/^#([0-9a-f]{3,8})$/);
  if (hex) {
    const digits = hex[1] ?? "";
    const expand = (value: string): number => Number.parseInt(value.length === 1 ? value + value : value, 16);
    if (digits.length === 3 || digits.length === 4) {
      return {
        r: expand(digits[0] ?? "0"),
        g: expand(digits[1] ?? "0"),
        b: expand(digits[2] ?? "0"),
        a: digits.length === 4 ? expand(digits[3] ?? "f") / 255 : 1,
      };
    }
    if (digits.length === 6 || digits.length === 8) {
      return {
        r: Number.parseInt(digits.slice(0, 2), 16),
        g: Number.parseInt(digits.slice(2, 4), 16),
        b: Number.parseInt(digits.slice(4, 6), 16),
        a: digits.length === 8 ? Number.parseInt(digits.slice(6, 8), 16) / 255 : 1,
      };
    }
    return null;
  }

  const functional = css.match(/^(rgba?|hsla?|oklch|oklab|color)\((.*)\)$/);
  if (!functional) return null;

  const name = functional[1] ?? "";
  const body = functional[2] ?? "";
  const p3 = body.match(/^display-p3\s+(.*)$/);
  const parts = (p3?.[1] ?? body).replace(/\//g, " ").split(/[,\s]+/).filter(Boolean);

  if (p3) {
    const [r = "0", g = "0", b = "0", alpha] = parts;
    const [lr, lg, lb] = p3ToLinearSrgb(numberOf(r), numberOf(g), numberOf(b));
    const colour = fromLinearRgb([lr, lg, lb]);
    return { ...colour, a: alpha === undefined ? 1 : numberOf(alpha) };
  }

  if (name === "rgb" || name === "rgba") {
    const [r = "0", g = "0", b = "0", alpha] = parts;
    return { r: numberOf(r, 255), g: numberOf(g, 255), b: numberOf(b, 255), a: alpha === undefined ? 1 : numberOf(alpha) };
  }

  if (name === "hsl" || name === "hsla") {
    const [h = "0", s = "0", l = "0", alpha] = parts;
    const [r, g, b] = hslToRgb(numberOf(h), numberOf(s), numberOf(l));
    return { r, g, b, a: alpha === undefined ? 1 : numberOf(alpha) };
  }

  if (name === "oklch") {
    const [l = "0", c = "0", h = "0", alpha] = parts;
    const hue = (numberOf(h) * Math.PI) / 180;
    const chroma = numberOf(c);
    const [lr, lg, lb] = oklabToLinearSrgb(numberOf(l), Math.cos(hue) * chroma, Math.sin(hue) * chroma);
    const colour = fromLinearRgb([lr, lg, lb]);
    return { ...colour, a: alpha === undefined ? 1 : numberOf(alpha) };
  }

  if (name === "oklab") {
    const [l = "0", a = "0", b = "0", alpha] = parts;
    const colour = fromLinearRgb(oklabToLinearSrgb(numberOf(l), numberOf(a), numberOf(b)));
    return { ...colour, a: alpha === undefined ? 1 : numberOf(alpha) };
  }

  // An unknown `color()` space or misspelt function is reported, never guessed.
  return null;
}

/** Round-trips through the sRGB gamut the way a display would. */
export function toSrgb(colour: Rgba): Rgba {
  return {
    r: Math.round(clamp(colour.r / 255) * 255),
    g: Math.round(clamp(colour.g / 255) * 255),
    b: Math.round(clamp(colour.b / 255) * 255),
    a: colour.a,
  };
}

/** Composites `top` over `bottom` (both non-premultiplied). */
export function composite(bottom: Rgba, top: Rgba): Rgba {
  const alpha = top.a + bottom.a * (1 - top.a);
  if (alpha === 0) return { r: 0, g: 0, b: 0, a: 0 };
  const mix = (channel: "r" | "g" | "b"): number =>
    (top[channel] * top.a + bottom[channel] * bottom.a * (1 - top.a)) / alpha;
  return { r: mix("r"), g: mix("g"), b: mix("b"), a: alpha };
}

/** WCAG 2.x relative luminance of an opaque sRGB colour. */
export function relativeLuminance(colour: Rgba): number {
  const { r, g, b } = toSrgb(colour);
  return 0.2126 * toLinear(r / 255) + 0.7152 * toLinear(g / 255) + 0.0722 * toLinear(b / 255);
}

/** WCAG 2.x contrast ratio; both colours must be opaque. */
export function contrastRatio(a: Rgba, b: Rgba): number {
  const first = relativeLuminance(a);
  const second = relativeLuminance(b);
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Contrast between text and the stack of backgrounds behind it.
 *
 * `backgrounds` runs from the element's own background outwards to the page
 * root; missing or transparent entries are skipped, and anything the parser
 * cannot read is reported as `unparsed` rather than guessed at.
 */
export function textContrast(
  colour: string,
  backgrounds: string[],
): { ratio: number; colour: Rgba; background: Rgba; unparsed: string[] } | { ratio: null; unparsed: string[] } {
  const unparsed: string[] = [];
  const foreground = parseColour(colour);
  if (!foreground) return { ratio: null, unparsed: [colour] };

  const layers: Rgba[] = [];
  for (const entry of backgrounds) {
    if (!entry) continue;
    const parsed = parseColour(entry);
    if (parsed) layers.push(parsed);
    // `transparent` and `none` simply mean "see through to the next layer"; any
    // other unreadable colour would silently skew the result, so it is reported.
    else if (entry !== "transparent" && entry !== "none") unparsed.push(entry);
  }

  // Composite outwards-in: page, then each ancestor, ending with the element.
  let background: Rgba = { r: 255, g: 255, b: 255, a: 1 };
  for (let index = layers.length - 1; index >= 0; index -= 1) {
    background = composite(background, layers[index] ?? { r: 0, g: 0, b: 0, a: 0 });
  }

  const text = foreground.a < 1 ? composite(background, foreground) : foreground;
  return { ratio: contrastRatio(toSrgb(text), toSrgb(background)), colour: text, background, unparsed };
}
