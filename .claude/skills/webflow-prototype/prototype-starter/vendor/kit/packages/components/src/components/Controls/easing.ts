// Cubic-bezier easing curves for the easing editor: reading and writing them, the presets, and the
// curve's value at a point in time. Pure.
import { trim } from "./parts";

/** x1, y1, x2, y2 of a CSS cubic-bezier(). The x values stay within 0–1; the y values may overshoot. */
export type Bezier = readonly [number, number, number, number];

/** A named curve. */
export interface EasingPreset {
  name: string;
  value: Bezier;
}

/** Weftly's own curve first, then the CSS keywords. */
export const EASING_PRESETS: readonly EasingPreset[] = [
  { name: "Weftly", value: [0.64, 0.05, 0, 1] },
  { name: "Ease", value: [0.25, 0.1, 0.25, 1] },
  { name: "Ease in", value: [0.42, 0, 1, 1] },
  { name: "Ease out", value: [0, 0, 0.58, 1] },
  { name: "Ease in-out", value: [0.42, 0, 0.58, 1] },
  { name: "Linear", value: [0, 0, 1, 1] },
];

const KEYWORDS: Record<string, Bezier> = {
  ease: [0.25, 0.1, 0.25, 1],
  linear: [0, 0, 1, 1],
  "ease-in": [0.42, 0, 1, 1],
  "ease-out": [0, 0, 0.58, 1],
  "ease-in-out": [0.42, 0, 0.58, 1],
};

/** Reads "cubic-bezier(.64, .05, 0, 1)" or a keyword (ease, linear, ease-in, ease-out, ease-in-out). */
export function parseEasing(text: string): Bezier | null {
  const t = text.trim().toLowerCase();
  if (KEYWORDS[t]) return KEYWORDS[t];
  const m = /^cubic-bezier\(([^)]*)\)$/.exec(t);
  if (!m) return null;
  const parts = (m[1] ?? "").split(",").map((s) => s.trim());
  if (parts.length !== 4 || parts.some((p) => !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(p))) return null;
  const [x1, y1, x2, y2] = parts.map(Number) as [number, number, number, number];
  if (x1 < 0 || x1 > 1 || x2 < 0 || x2 > 1) return null;
  return [x1, y1, x2, y2];
}

/** "cubic-bezier(0.64, 0.05, 0, 1)". */
export function formatBezier(b: Bezier): string {
  return `cubic-bezier(${b.map((n) => trim(n, 3)).join(", ")})`;
}

/** Whether two curves are the same to three decimals. */
export function sameBezier(a: Bezier, b: Bezier): boolean {
  return a.every((n, i) => Math.abs(n - (b[i] as number)) < 5e-4);
}

const coord = (p1: number, p2: number, t: number) => {
  const u = 1 - t;
  return 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t;
};
const slope = (p1: number, p2: number, t: number) => {
  const u = 1 - t;
  return 3 * u * u * p1 + 6 * u * t * (p2 - p1) + 3 * t * t * (1 - p2);
};

/** How far along the motion is (y) when `x` of the time has passed, as a browser works it out. */
export function bezierAt([x1, y1, x2, y2]: Bezier, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  // Newton's method first; it is fast and nearly always enough.
  let t = x;
  for (let i = 0; i < 8; i++) {
    const err = coord(x1, x2, t) - x;
    if (Math.abs(err) < 1e-7) return coord(y1, y2, t);
    const d = slope(x1, x2, t);
    if (Math.abs(d) < 1e-6) break;
    t = Math.min(1, Math.max(0, t - err / d));
  }
  // Where the slope is flat, halve the interval instead.
  let [lo, hi] = [0, 1];
  t = x;
  for (let i = 0; i < 40; i++) {
    const v = coord(x1, x2, t);
    if (Math.abs(v - x) < 1e-7) break;
    if (v < x) lo = t;
    else hi = t;
    t = (lo + hi) / 2;
  }
  return coord(y1, y2, t);
}
