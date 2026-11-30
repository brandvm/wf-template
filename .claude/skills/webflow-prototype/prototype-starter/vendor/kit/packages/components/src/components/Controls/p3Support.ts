// Whether this screen and browser can show Display P3 colours. The window can move between displays, so
// the display check is a live media query.
import { useSyncExternalStore } from "react";

/** What can show P3 here: both, not the display, or not the browser at all. */
export type P3Status = "supported" | "no-display" | "no-browser";

const QUERY = "(color-gamut: p3)";

function browserDrawsP3(): boolean {
  return typeof CSS !== "undefined" && typeof CSS.supports === "function"
    ? CSS.supports("color", "color(display-p3 1 0 0)")
    : false;
}

/** The current status, read straight from the browser. */
export function readP3Status(): P3Status {
  if (!browserDrawsP3()) return "no-browser";
  if (typeof matchMedia !== "function") return "no-display";
  return matchMedia(QUERY).matches ? "supported" : "no-display";
}

function subscribe(onChange: () => void): () => void {
  if (typeof matchMedia !== "function") return () => {};
  const query = matchMedia(QUERY);
  query.addEventListener?.("change", onChange);
  return () => query.removeEventListener?.("change", onChange);
}

/**
 * The P3 status, kept up to date as the window moves between displays. `override` ("supported" or
 * "unsupported", meaning the display) replaces detection, for tests and documentation.
 */
export function useP3Status(override?: "supported" | "unsupported"): P3Status {
  const detected = useSyncExternalStore(subscribe, readP3Status, () => "no-display" as const);
  if (override === "supported") return "supported";
  if (override === "unsupported") return "no-display";
  return detected;
}
