// The open tab's outline in the connected client tabs: one surface with the panel under it. Convex corners at its
// top, concave flares at its foot that curve out into the panel's top edge, as in Chrome.
//
// Each side of the tab meets the panel in one of three ways, decided by the room (the gap) between that side and
// the panel's own outer edge:
//   - "flare": room for a whole flare and the panel's whole corner (gap >= flare + panelRadius). The flare is full
//     size; at exactly that gap the flare and the panel's corner join in an S, with no straight run between them.
//   - "s-curve": less room than that. The gap is shared between the flare and the panel's corner in proportion to
//     their sizes, so the two still join in a smooth S, only smaller (16 = 8 + 8). Seen while a tab slides to or
//     from the panel's edge; at rest a tab is either flush or a whole flare and corner away.
//   - "flush": no gap. The tab's side runs straight down into the panel's side, and the tab's top corner is the
//     panel's corner.
// Where the panel runs on past the tab (gap Infinity, the default, as under the app's title bar), every side is a
// full flare.

export interface TabShapeInput {
  /** The tab's own box. */
  width: number;
  /** From the shape's top down to the panel's top edge, where the flares end. */
  height: number;
  /** The top corners. Clamped to half the width and to the height. */
  radius: number;
  /** The concave flares at the foot. Clamped so they and the top corners fit the height. */
  flare: number;
  /** Room from the tab's left side to the panel's left edge. Infinity (the default): the panel runs on. */
  leftGap?: number;
  /** Room from the tab's right side to the panel's right edge. */
  rightGap?: number;
  /** The panel's own outer corners, where a gap ends at a panel edge. Defaults to the flare. */
  panelRadius?: number;
}

export type TabEdge = "flare" | "s-curve" | "flush";

export interface TabShapeSide {
  /** How this side meets the panel. */
  edge: TabEdge;
  /** The concave flare at its foot: 0 when flush. */
  flare: number;
  /** The panel's outer corner as this outline redraws it, in an S-curve; 0 otherwise. */
  corner: number;
}

export interface TabShape {
  radius: number;
  left: TabShapeSide;
  right: TabShapeSide;
  /** How far the outline reaches past the tab's box: beside it, and below the panel's top edge. */
  extent: { left: number; right: number; below: number };
  /**
   * The outline as an SVG path, with the tab's top-left corner at 0,0. Where a side is flush or an S-curve, the
   * outline goes on below the panel's top edge by the panel's radius, to fill the panel's own rounded corner there:
   * painted over the panel in the same colour, the two read as one shape.
   */
  path: string;
}

/** Below this, a gap is no gap: the side is flush. */
const FLUSH = 1;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** A coordinate, kept short and never "-0". */
const num = (v: number) => {
  const r = Math.round(v * 1000) / 1000;
  return String(Object.is(r, -0) ? 0 : r);
};

/** Resolves one side from its gap. */
function side(gap: number, flare: number, panelRadius: number): TabShapeSide {
  const g = Math.max(0, gap);
  if (g >= flare + panelRadius) return { edge: "flare", flare, corner: 0 };
  if (g < FLUSH) return { edge: "flush", flare: 0, corner: 0 };
  const f = (g * flare) / (flare + panelRadius);
  return { edge: "s-curve", flare: f, corner: g - f };
}

/** The open tab's outline and how each side meets the panel. Pure: the same input always draws the same shape. */
export function tabShape({
  width,
  height,
  radius,
  flare,
  leftGap = Infinity,
  rightGap = Infinity,
  panelRadius,
}: TabShapeInput): TabShape {
  const w = Math.max(0, width);
  const h = Math.max(0, height);
  const r = clamp(radius, 0, Math.min(w / 2, h));
  const f = clamp(flare, 0, h - r);
  const pr = Math.max(0, panelRadius ?? f);
  const left = side(leftGap, f, pr);
  const right = side(rightGap, f, pr);

  // A small path builder that skips lines of no length, so a clamped shape has no stray points.
  const d: string[] = [];
  let at: [number, number] = [0, 0];
  const move = (x: number, y: number) => {
    d.push(`M${num(x)} ${num(y)}`);
    at = [x, y];
  };
  const line = (x: number, y: number) => {
    if (Math.abs(x - at[0]) < 1e-6 && Math.abs(y - at[1]) < 1e-6) return;
    d.push(`L${num(x)} ${num(y)}`);
    at = [x, y];
  };
  /** A quarter circle to x,y: sweep 1 turns clockwise on screen (a convex corner), 0 anticlockwise (a flare). */
  const arc = (radius: number, sweep: 0 | 1, x: number, y: number) => {
    if (radius <= 0) return line(x, y);
    d.push(`A${num(radius)} ${num(radius)} 0 0 ${sweep} ${num(x)} ${num(y)}`);
    at = [x, y];
  };

  // The left foot, from the bottom up to the tab's left side.
  const leftReach = left.flare + left.corner;
  let leftStart: [number, number];
  if (left.edge === "flare") {
    leftStart = [-left.flare, h];
    move(...leftStart);
    arc(left.flare, 0, 0, h - left.flare);
  } else if (left.edge === "s-curve") {
    leftStart = [-leftReach, h + pr];
    move(...leftStart);
    line(-leftReach, h + left.corner);
    arc(left.corner, 1, -left.flare, h);
    arc(left.flare, 0, 0, h - left.flare);
  } else {
    leftStart = [0, h + pr];
    move(...leftStart);
  }

  // Up the left side, across the top.
  line(0, r);
  arc(r, 1, r, 0);
  line(w - r, 0);
  arc(r, 1, w, r);

  // Down the right side to the right foot.
  const rightReach = right.flare + right.corner;
  if (right.edge === "flare") {
    line(w, h - right.flare);
    arc(right.flare, 0, w + right.flare, h);
  } else if (right.edge === "s-curve") {
    line(w, h - right.flare);
    arc(right.flare, 0, w + right.flare, h);
    arc(right.corner, 1, w + rightReach, h + right.corner);
    line(w + rightReach, h + pr);
  } else {
    line(w, h + pr);
  }

  // Back along the bottom. Below the panel's top edge the outline only ever covers the panel itself.
  const bottom = Math.max(at[1], leftStart[1]);
  line(at[0], bottom);
  line(leftStart[0], bottom);
  d.push("Z");

  return {
    radius: r,
    left,
    right,
    extent: { left: leftReach, right: rightReach, below: bottom - h },
    path: d.join(""),
  };
}

/**
 * One flare as drawn on its own: a square of the flare's size with the quarter circle cut from its far top corner,
 * plus `overlap` px on its near side that runs under the tab's body, so the two never leave a seam between them.
 * Drawn for the left foot; mirror it for the right.
 */
export function flarePath(flare: number, overlap = 1): string {
  if (flare <= 0) return "";
  const f = num(flare);
  return `M0 ${f}A${f} ${f} 0 0 0 ${f} 0H${num(flare + overlap)}V${f}Z`;
}
