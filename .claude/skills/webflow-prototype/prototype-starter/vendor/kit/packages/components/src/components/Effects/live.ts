import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";

/* Ambient motion runs only while someone can see it: the element is on screen, the page is shown, and reduced
   motion is off. These hooks are the Effects parts' shared answer to those three questions. */

const REDUCE = "(prefers-reduced-motion: reduce)";

function subscribeMotion(change: () => void) {
  if (typeof matchMedia !== "function") return () => {};
  const query = matchMedia(REDUCE);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}
const reducedNow = () => typeof matchMedia === "function" && matchMedia(REDUCE).matches;

/** True while the system asks for reduced motion. Follows the setting live. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeMotion, reducedNow, () => false);
}

function subscribeShown(change: () => void) {
  document.addEventListener("visibilitychange", change);
  return () => document.removeEventListener("visibilitychange", change);
}
const shownNow = () => !document.hidden;

/**
 * True while the element is at least partly on screen and its page isn't hidden (another tab, a minimised
 * window). Without IntersectionObserver (tests, old engines) it counts as on screen.
 */
export function useLive(ref: RefObject<Element | null>): boolean {
  const [onScreen, setOnScreen] = useState(true);
  const shown = useSyncExternalStore(subscribeShown, shownNow, () => true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      const last = entries[entries.length - 1];
      if (last) setOnScreen(last.isIntersecting);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return onScreen && shown;
}
