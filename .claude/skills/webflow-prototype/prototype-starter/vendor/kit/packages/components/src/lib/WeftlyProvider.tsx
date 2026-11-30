import { useEffect, type ReactNode } from "react";
import { cx } from "./cx";
import { FileIconThemeContext, type FileIconTheme } from "./fileIcons";

const KEYBOARD_KEYS = new Set([
  "Tab",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
  "Enter",
  " ",
  "Escape",
  "PageUp",
  "PageDown",
  "F6",
]);

/**
 * Tracks whether the person is using the keyboard or the pointer, as `html[data-kbd]`.
 * The focus ring shows only after keyboard navigation; a click puts it away.
 */
export function useKeyboardModality(): void {
  useEffect(() => {
    const html = document.documentElement;
    const onKey = (e: KeyboardEvent) => {
      if (KEYBOARD_KEYS.has(e.key) && !e.metaKey) html.setAttribute("data-kbd", "");
    };
    const onPointer = () => html.removeAttribute("data-kbd");
    addEventListener("keydown", onKey, true);
    addEventListener("pointerdown", onPointer, true);
    return () => {
      removeEventListener("keydown", onKey, true);
      removeEventListener("pointerdown", onPointer, true);
    };
  }, []);
}

export interface WeftlyProviderProps {
  children: ReactNode;
  className?: string;
  /** Colour file icons (Material Icon Theme, the default) or Weftly's monochrome ones. */
  fileIcons?: FileIconTheme;
  /**
   * How roomy everything is: Compact (24 to 28 px controls, 12 px text), the default, or Relaxed (28 to 32, 13).
   * Menus, dialogs and tooltips open outside the provider, so the whole page takes it.
   */
  density?: Density;
}

export const DENSITIES = ["compact", "relaxed"] as const;
export type Density = (typeof DENSITIES)[number];

/**
 * Wrap the app (or any island of Weftly UI) in this once. It sets the base type and colour that every
 * component inherits and turns on keyboard-only focus rings.
 */
export function WeftlyProvider({
  children,
  className,
  fileIcons = "colour",
  density = "compact",
}: WeftlyProviderProps) {
  useKeyboardModality();
  // Menus, dialogs and tooltips are portalled to <body>, outside this element: the page carries the density too.
  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute("data-density", density);
    return () => html.removeAttribute("data-density");
  }, [density]);
  return (
    <FileIconThemeContext.Provider value={fileIcons}>
      <div className={cx("w", className)} data-density={density}>
        {children}
      </div>
    </FileIconThemeContext.Provider>
  );
}
