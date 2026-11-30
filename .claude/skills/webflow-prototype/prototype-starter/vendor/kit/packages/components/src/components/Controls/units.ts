// Lengths with units for the unit field: reading "2rem" or "auto", and converting between units. Pure.
import { trim } from "./parts";

/** The units the unit field offers unless told otherwise. */
export const DEFAULT_UNITS = ["px", "rem", "em", "%", "vw", "vh", "auto"] as const;

/** A number with a unit, or "auto" (which has no number). */
export interface UnitValue {
  /** Null for "auto". */
  value: number | null;
  unit: string;
}

/** What a unit is measured against. Without the right one, a conversion keeps the number as it is. */
export interface UnitContext {
  /** The root font size in px, for rem. */
  rootSize?: number;
  /** The element's font size in px, for em. Defaults to the root size. */
  emSize?: number;
  /** What 100% is, in px: usually the parent's width. */
  percentOf?: number;
  /** The viewport width in px, for vw. */
  viewportWidth?: number;
  /** The viewport height in px, for vh. */
  viewportHeight?: number;
}

/**
 * Reads "2rem", "-1.5 em", ".5", "auto" (any case). A bare number takes `fallbackUnit`. Returns null for
 * anything else, including a unit that isn't in `units`.
 */
export function parseUnitValue(
  text: string,
  units: readonly string[] = DEFAULT_UNITS,
  fallbackUnit = "px",
): UnitValue | null {
  const t = text.trim().toLowerCase();
  if (t === "auto") return units.includes("auto") ? { value: null, unit: "auto" } : null;
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*([a-z%]*)$/.exec(t);
  if (!m) return null;
  const unit = m[2] || fallbackUnit;
  if (!units.includes(unit) || unit === "auto") return null;
  return { value: Number(m[1]), unit };
}

/** "2rem", "-0.5px", "auto". Numbers keep at most three decimals. */
export function formatUnitValue({ value, unit }: UnitValue): string {
  return value === null || unit === "auto" ? "auto" : `${trim(value)}${unit}`;
}

/** How many px one of a unit is, or null when that depends on something the context doesn't give. */
export function pxPer(unit: string, context: UnitContext = {}): number | null {
  const root = context.rootSize ?? 16;
  switch (unit) {
    case "px":
      return 1;
    case "rem":
      return root;
    case "em":
      return context.emSize ?? root;
    case "%":
      return context.percentOf === undefined ? null : context.percentOf / 100;
    case "vw":
      return context.viewportWidth === undefined ? null : context.viewportWidth / 100;
    case "vh":
      return context.viewportHeight === undefined ? null : context.viewportHeight / 100;
    case "vmin":
    case "vmax": {
      const { viewportWidth: w, viewportHeight: h } = context;
      if (w === undefined || h === undefined) return null;
      return (unit === "vmin" ? Math.min(w, h) : Math.max(w, h)) / 100;
    }
    case "pt":
      return 4 / 3;
    default:
      return null;
  }
}

/**
 * Converts a number from one unit to another: 32px to 2rem with a 16 px root. Returns null when it can't
 * (a % without `percentOf`, a vw without `viewportWidth`, an unknown unit).
 */
export function convertUnit(
  value: number,
  from: string,
  to: string,
  context: UnitContext = {},
): number | null {
  if (from === to) return value;
  const a = pxPer(from, context);
  const b = pxPer(to, context);
  if (a === null || b === null || b === 0) return null;
  return Number(((value * a) / b).toFixed(4));
}

/**
 * The value after switching its unit: converted where possible, the same number where not. Switching to
 * "auto" drops the number; switching back from "auto" starts from `remembered`, the value before it.
 */
export function switchUnit(
  current: UnitValue,
  to: string,
  context: UnitContext = {},
  remembered: UnitValue = { value: 0, unit: to },
): UnitValue {
  if (to === "auto") return { value: null, unit: "auto" };
  const from = current.value === null ? remembered : current;
  if (from.value === null) return { value: 0, unit: to };
  const converted = convertUnit(from.value, from.unit, to, context);
  return { value: converted ?? from.value, unit: to };
}
