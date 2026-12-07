// Colour maths for the colour picker: parsing and formatting CSS colours, conversions between sRGB, HSL,
// HSV and OKLCH, and the WCAG contrast check. Pure functions, no DOM.

/** sRGB with channels 0–255 (not rounded) and alpha 0–1. */
export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}
/** Hue 0–360, saturation and lightness 0–100, alpha 0–1. */
export interface Hsla {
  h: number;
  s: number;
  l: number;
  a: number;
}
/** Hue 0–360, saturation and value (brightness) 0–100, alpha 0–1. What the picker's square and hue slider edit. */
export interface Hsva {
  h: number;
  s: number;
  v: number;
  a: number;
}
/** Lightness 0–1, chroma 0–0.4 or so, hue 0–360, alpha 0–1. */
export interface Oklch {
  l: number;
  c: number;
  h: number;
  a: number;
}

/** The ways a colour can be written. */
export type ColorFormat = "hex" | "rgb" | "hsl" | "oklch" | "p3";

/** A Display P3 colour: red, green and blue 0–1 (encoded, as CSS writes them) and alpha 0–1. */
export interface P3 {
  r: number;
  g: number;
  b: number;
  a: number;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const wrapHue = (h: number) => ((h % 360) + 360) % 360;
/** Rounds to a number of decimal places and drops trailing zeros (and a negative zero). */
const fixed = (n: number, places: number) => {
  const r = Number(n.toFixed(places));
  return String(Object.is(r, -0) ? 0 : r);
};

/* ---------- Hex ---------- */

/** "#abc", "#abcd", "#aabbcc" and "#aabbccdd" (the # is optional). Anything else is null. */
export function parseHex(text: string): Rgba | null {
  const hex = text.trim().replace(/^#/, "");
  if (!/^[0-9a-f]+$/i.test(hex) || ![3, 4, 6, 8].includes(hex.length)) return null;
  const full = hex.length <= 4 ? [...hex].map((c) => c + c).join("") : hex;
  const at = (i: number) => parseInt(full.slice(i, i + 2), 16);
  return { r: at(0), g: at(2), b: at(4), a: full.length === 8 ? at(6) / 255 : 1 };
}

const hex2 = (n: number) =>
  Math.round(clamp(n, 0, 255))
    .toString(16)
    .padStart(2, "0")
    .toUpperCase();

/** "#007AFF", or "#007AFF80" when the colour is see-through. */
export function formatHex({ r, g, b, a }: Rgba): string {
  return `#${hex2(r)}${hex2(g)}${hex2(b)}${a < 1 ? hex2(a * 255) : ""}`;
}

/* ---------- Conversions ---------- */

export function rgbToHsl({ r, g, b, a }: Rgba): Hsla {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l: l * 100, a };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return { h: wrapHue(h * 60), s: clamp(s * 100, 0, 100), l: l * 100, a };
}

export function hslToRgb({ h, s, l, a }: Hsla): Rgba {
  const S = clamp(s, 0, 100) / 100;
  const L = clamp(l, 0, 100) / 100;
  const k = (n: number) => (n + wrapHue(h) / 30) % 12;
  const f = (n: number) => L - S * Math.min(L, 1 - L) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return { r: f(0) * 255, g: f(8) * 255, b: f(4) * 255, a };
}

/** To hue, saturation and brightness. A grey has no hue of its own, so `keepHue` is used for it. */
export function rgbToHsv({ r, g, b, a }: Rgba, keepHue = 0): Hsva {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const d = max - Math.min(R, G, B);
  const v = max * 100;
  const s = max === 0 ? 0 : (d / max) * 100;
  if (d === 0) return { h: keepHue, s, v, a };
  const h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return { h: wrapHue(h * 60), s, v, a };
}

export function hsvToRgb({ h, s, v, a }: Hsva): Rgba {
  const S = clamp(s, 0, 100) / 100;
  const V = clamp(v, 0, 100) / 100;
  const f = (n: number) => {
    const k = (n + wrapHue(h) / 60) % 6;
    return V - V * S * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return { r: f(5) * 255, g: f(3) * 255, b: f(1) * 255, a };
}

const toLinear = (c: number) => {
  const x = c / 255;
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (x: number) =>
  255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.sign(x) * Math.abs(x) ** (1 / 2.4) - 0.055);

/** sRGB to OKLCH (Björn Ottosson's OKLab, in polar form). */
export function rgbToOklch({ r, g, b, a }: Rgba): Oklch {
  const [R, G, B] = [toLinear(r), toLinear(g), toLinear(b)];
  const l_ = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m_ = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s_ = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const Bb = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;
  const c = Math.hypot(A, Bb);
  // Below this chroma the hue is noise from rounding: call it 0, as browsers do for greys.
  const h = c < 1e-4 ? 0 : wrapHue((Math.atan2(Bb, A) * 180) / Math.PI);
  return { l: L, c: c < 1e-4 ? 0 : c, h, a };
}

/** OKLCH to sRGB. Colours outside sRGB are clipped to its edge, channel by channel. */
export function oklchToRgb({ l, c, h, a }: Oklch): Rgba {
  const hr = (h * Math.PI) / 180;
  const A = c * Math.cos(hr);
  const B = c * Math.sin(hr);
  const l_ = l + 0.3963377774 * A + 0.2158037573 * B;
  const m_ = l - 0.1055613458 * A - 0.0638541728 * B;
  const s_ = l - 0.0894841775 * A - 1.291485548 * B;
  const [L, M, S] = [l_ ** 3, m_ ** 3, s_ ** 3];
  const R = 4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S;
  const G = -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S;
  const Bl = -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S;
  return {
    r: clamp(fromLinear(R), 0, 255),
    g: clamp(fromLinear(G), 0, 255),
    b: clamp(fromLinear(Bl), 0, 255),
    a,
  };
}

/* ---------- Display P3 ---------- */

type Matrix = readonly [readonly number[], readonly number[], readonly number[]];
const mul = (m: Matrix, [x, y, z]: readonly [number, number, number]): [number, number, number] =>
  m.map((row) => (row[0] as number) * x + (row[1] as number) * y + (row[2] as number) * z) as [
    number,
    number,
    number,
  ];
// The CSS Color 4 matrices, D65 white for both spaces.
const SRGB_TO_XYZ: Matrix = [
  [0.41239079926595934, 0.357584339383878, 0.1804807884018343],
  [0.21263900587151027, 0.715168678767756, 0.07219231536073371],
  [0.01933081871559182, 0.11919477979462598, 0.9505321522496607],
];
const XYZ_TO_SRGB: Matrix = [
  [3.2409699419045226, -1.537383177570094, -0.4986107602930034],
  [-0.9692436362808796, 1.8759675015077202, 0.04155505740717559],
  [0.05563007969699366, -0.20397695888897652, 1.0569715142428786],
];
const P3_TO_XYZ: Matrix = [
  [0.4865709486482162, 0.26566769316909306, 0.1982172852343625],
  [0.2289745640697488, 0.6917385218365064, 0.079286914093745],
  [0, 0.04511338185890264, 1.043944368900976],
];
const XYZ_TO_P3: Matrix = [
  [2.493496911941425, -0.9313836179191239, -0.40271078445071684],
  [-0.8294889695615747, 1.7626640603183463, 0.023624685841943577],
  [0.03584583024378447, -0.07617238926804182, 0.9568845240076872],
];
// Display P3 uses the sRGB transfer curve, on channels 0–1. Signs are kept so out-of-range values survive.
const lin = (c: number) => {
  const x = Math.abs(c);
  return Math.sign(c) * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
};
const enc = (c: number) => {
  const x = Math.abs(c);
  return Math.sign(c) * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
};

/** sRGB to Display P3. Every sRGB colour is inside P3, so the channels always land within 0–1. */
export function srgbToP3({ r, g, b, a }: Rgba): P3 {
  const linear = [lin(r / 255), lin(g / 255), lin(b / 255)] as const;
  const [x, y, z] = mul(XYZ_TO_P3, mul(SRGB_TO_XYZ, linear)).map(enc) as [number, number, number];
  return { r: clamp(x, 0, 1), g: clamp(y, 0, 1), b: clamp(z, 0, 1), a };
}

/** Display P3 to sRGB, before clipping: channels 0–255 that may fall outside that range. */
export function p3ToSrgbUnclipped({ r, g, b, a }: P3): Rgba {
  const [x, y, z] = mul(XYZ_TO_SRGB, mul(P3_TO_XYZ, [lin(r), lin(g), lin(b)])).map(enc) as [
    number,
    number,
    number,
  ];
  return { r: x * 255, g: y * 255, b: z * 255, a };
}

/** Display P3 to sRGB, each channel clipped to the sRGB edge. */
export function p3ToSrgb(p3: P3): Rgba {
  const { r, g, b, a } = p3ToSrgbUnclipped(p3);
  return { r: clamp(r, 0, 255), g: clamp(g, 0, 255), b: clamp(b, 0, 255), a };
}

/** Whether a P3 colour can be shown in sRGB, within half a step of 255. */
export function p3InSrgb(p3: P3): boolean {
  const { r, g, b } = p3ToSrgbUnclipped(p3);
  return [r, g, b].every((c) => c >= -0.5 && c <= 255.5);
}

/** Reads "color(display-p3 1 0 0)" and "color(display-p3 100% 0% 0% / 50%)". Null for anything else. */
export function parseP3(text: string): P3 | null {
  const m = /^color\(\s*display-p3\s+(.*)\)$/i.exec(text.trim());
  if (!m) return null;
  const [main = "", alpha, extra] = (m[1] ?? "").split("/").map((x) => x.trim());
  if (extra !== undefined) return null;
  const parts = main.split(/\s+/).filter(Boolean);
  if (parts.length !== 3) return null;
  const [r, g, b] = parts.map((x) => num(x.toLowerCase(), 1));
  const a = alphaOf(alpha);
  if (r == null || g == null || b == null || a === null) return null;
  return { r: clamp(r, 0, 1), g: clamp(g, 0, 1), b: clamp(b, 0, 1), a };
}

/** "color(display-p3 1 0.2 0)", or with " / 50%" when see-through. Channels keep four decimals. */
export function formatP3({ r, g, b, a }: P3): string {
  const ch = [r, g, b].map((n) => fixed(clamp(n, 0, 1), 4)).join(" ");
  return `color(display-p3 ${ch}${alphaPart(a)})`;
}

/* ---------- Parsing CSS ---------- */

const NAMED: Record<string, Rgba> = {
  transparent: { r: 0, g: 0, b: 0, a: 0 },
  black: { r: 0, g: 0, b: 0, a: 1 },
  white: { r: 255, g: 255, b: 255, a: 1 },
};

/** Splits "rgb(1, 2, 3 / 50%)" style arguments into [channels, alpha]. Commas and spaces both work. */
function args(inner: string): [string[], string | undefined] | null {
  const [main = "", alpha, extra] = inner.split("/").map((s) => s.trim());
  if (extra !== undefined) return null;
  const parts = main.split(/[\s,]+/).filter(Boolean);
  if (alpha === undefined && parts.length === 4) return [parts.slice(0, 3), parts[3]];
  return parts.length === 3 ? [parts, alpha] : null;
}

/** A plain number or a percentage, where 100% is `full`. "none" counts as 0, as in CSS. */
function num(text: string | undefined, full: number): number | null {
  if (text === undefined) return null;
  if (text === "none") return 0;
  const m = /^(-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?)(%?)$/i.exec(text);
  if (!m) return null;
  const n = Number(m[1]);
  return m[2] ? (n / 100) * full : n;
}

function alphaOf(text: string | undefined): number | null {
  if (text === undefined) return 1;
  const n = num(text, 1);
  return n === null ? null : clamp(n, 0, 1);
}

function hueOf(text: string | undefined): number | null {
  if (text === undefined) return null;
  const m = /^(-?(?:\d+\.?\d*|\.\d+))(deg|turn|rad|grad)?$/i.exec(text);
  if (!m) return text === "none" ? 0 : null;
  const n = Number(m[1]);
  const unit = (m[2] ?? "deg").toLowerCase();
  const deg =
    unit === "turn" ? n * 360 : unit === "rad" ? (n * 180) / Math.PI : unit === "grad" ? n * 0.9 : n;
  return wrapHue(deg);
}

/**
 * Reads any colour the picker understands: hex (3, 4, 6 or 8 digits), rgb()/rgba(), hsl()/hsla(),
 * oklch() and color(display-p3) (clipped to sRGB), with comma or space syntax and an optional alpha, plus "transparent", "black" and "white".
 * Returns null for anything else.
 */
export function parseColor(text: string): Rgba | null {
  const t = text.trim().toLowerCase();
  if (NAMED[t]) return { ...NAMED[t] };
  if (t.startsWith("#")) return parseHex(t);
  if (t.startsWith("color(")) {
    const p3 = parseP3(t);
    return p3 && p3ToSrgb(p3);
  }
  const m = /^(rgba?|hsla?|oklch)\((.*)\)$/.exec(t);
  if (!m) return null;
  const parsed = args(m[2] ?? "");
  if (!parsed) return null;
  const [[x, y, z], alphaText] = parsed;
  const a = alphaOf(alphaText);
  if (a === null) return null;
  const fn = m[1] ?? "";
  if (fn.startsWith("rgb")) {
    const [r, g, b] = [num(x, 255), num(y, 255), num(z, 255)];
    if (r === null || g === null || b === null) return null;
    return { r: clamp(r, 0, 255), g: clamp(g, 0, 255), b: clamp(b, 0, 255), a };
  }
  if (fn.startsWith("hsl")) {
    const h = hueOf(x);
    const [s, l] = [
      num(y?.endsWith("%") ? y : y && `${y}%`, 100),
      num(z?.endsWith("%") ? z : z && `${z}%`, 100),
    ];
    if (h === null || s === null || l === null) return null;
    return hslToRgb({ h, s, l, a });
  }
  // oklch: lightness is 0–1 or a percentage, chroma 0–0.4 or a percentage of 0.4.
  const [l, c, h] = [num(x, 1), num(y, 0.4), hueOf(z)];
  if (l === null || c === null || h === null) return null;
  return oklchToRgb({ l: clamp(l, 0, 1), c: Math.max(0, c), h, a });
}

/** Which way a colour is written, or null if it isn't one the picker reads. */
export function detectFormat(text: string): ColorFormat | null {
  if (!parseColor(text)) return null;
  const t = text.trim().toLowerCase();
  if (t.startsWith("rgb")) return "rgb";
  if (t.startsWith("hsl")) return "hsl";
  if (t.startsWith("oklch")) return "oklch";
  if (t.startsWith("color(")) return "p3";
  return "hex";
}

/* ---------- Formatting CSS ---------- */

const alphaPart = (a: number) => (a < 1 ? ` / ${fixed(a * 100, 0)}%` : "");

/** Writes a colour in a format: "#007AFF", "rgb(0 122 255)", "hsl(211 100% 50%)", "oklch(62.8% 0.21 255.1)". */
export function formatColor(color: Rgba, format: ColorFormat): string {
  if (format === "hex") return formatHex(color);
  if (format === "p3") return formatP3(srgbToP3(color));
  if (format === "rgb") {
    const [r, g, b] = [color.r, color.g, color.b].map((n) => fixed(clamp(n, 0, 255), 0));
    return `rgb(${r} ${g} ${b}${alphaPart(color.a)})`;
  }
  if (format === "hsl") {
    const { h, s, l } = rgbToHsl(color);
    return `hsl(${fixed(h, 0)} ${fixed(s, 0)}% ${fixed(l, 0)}%${alphaPart(color.a)})`;
  }
  const { l, c, h } = rgbToOklch(color);
  return `oklch(${fixed(l * 100, 1)}% ${fixed(c, 3)} ${fixed(h, 1)}${alphaPart(color.a)})`;
}

/* ---------- Contrast ---------- */

/** Lays a see-through colour over an opaque one. */
export function composite(top: Rgba, under: Rgba): Rgba {
  const mix = (x: number, y: number) => x * top.a + y * (1 - top.a);
  return { r: mix(top.r, under.r), g: mix(top.g, under.g), b: mix(top.b, under.b), a: 1 };
}

/** WCAG 2 relative luminance, 0 for black to 1 for white. */
export function relativeLuminance({ r, g, b }: Rgba): number {
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * The WCAG 2 contrast ratio of a foreground on a background, from 1 to 21. A see-through foreground is
 * laid over the background first; a see-through background is laid over white.
 */
export function contrastRatio(fg: Rgba, bg: Rgba): number {
  const under = bg.a < 1 ? composite(bg, NAMED.white as Rgba) : bg;
  const over = fg.a < 1 ? composite(fg, under) : fg;
  const [x, y] = [relativeLuminance(over), relativeLuminance(under)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** What a contrast ratio passes for normal text: AAA at 7, AA at 4.5, "AA large" (large text only) at 3. */
export type WcagLevel = "AAA" | "AA" | "AA large" | "Fails";
export function wcagLevel(ratio: number): WcagLevel {
  if (ratio >= 7) return "AAA";
  if (ratio >= 4.5) return "AA";
  if (ratio >= 3) return "AA large";
  return "Fails";
}

/** Mixes two colours in OKLCH, `amount` (0–1) of the way from `a` to `b`, the hue going the short way round. */
export function mixOklch(a: Rgba, b: Rgba, amount: number): Rgba {
  const [x, y] = [rgbToOklch(a), rgbToOklch(b)];
  const t = clamp(amount, 0, 1);
  // A grey has no hue: borrow the other colour's, so the mix doesn't swing through an unrelated one.
  const hx = x.c === 0 ? y.h : x.h;
  const hy = y.c === 0 ? x.h : y.h;
  let dh = hy - hx;
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  return oklchToRgb({
    l: x.l + (y.l - x.l) * t,
    c: x.c + (y.c - x.c) * t,
    h: wrapHue(hx + dh * t),
    a: x.a + (y.a - x.a) * t,
  });
}
