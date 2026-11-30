import { placeUnder } from "./place";
import { insideLayer, useLayer } from "./layers";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  type AriaRole,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { cx } from "./cx";
import { placeAtPoint } from "./placeAtPoint";

export interface PopupProps {
  /**
   * The control the popup hangs from. It stays attached to it while anything scrolls or resizes, and gets focus
   * back when the popup closes from the keyboard. Optional with `at`.
   */
  anchor?: RefObject<HTMLElement | null>;
  onClose: () => void;
  children: ReactNode;
  /** The popup is at least this wide, and never narrower than its anchor. */
  minWidth?: number;
  className?: string;
  label?: string;
  /** The surface's role: "menu" for a Menu. Nothing else draws its own role inside, so roles never nest. */
  role?: AriaRole;
  /** Open at a pointer position (a right-click) instead of under the anchor. The anchor still gets focus back. */
  at?: { x: number; y: number };
  /** Keys inside the popup, after Escape and Tab (which close it). The Menu moves between its items here. */
  onKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void;
}

/**
 * The floating surface under Menu: attached under (or, when there is no room, above) a control, or at a pointer.
 * It closes on Escape, Tab, a click outside and when its anchor scrolls out of sight, and focus goes back to the
 * anchor when it closes from the keyboard. It focuses the checked item first, or the first item. Internal: use Menu.
 */
/** The widest a menu grows to fit its items on one line, before its labels and notes cut off with an ellipsis. */
const MENU_MAX = 480;

/**
 * A menu's width: at least `least`, and wide enough that no item wraps (each item is one line: its label, then its
 * note or shortcut), up to MENU_MAX and the window's width.
 */
function fitWidth(p: HTMLElement, least: number): number {
  p.style.width = "max-content";
  const natural = p.offsetWidth;
  return Math.min(Math.max(least, natural), MENU_MAX, innerWidth - 16);
}

export function Popup({
  anchor,
  onClose,
  children,
  minWidth = 180,
  className,
  label,
  role,
  at,
  onKeyDown,
}: PopupProps) {
  const pop = useRef<HTMLDivElement>(null);
  const below = useRef<boolean | null>(null);
  useLayer();

  useLayoutEffect(() => {
    const place = () => {
      const a = anchor?.current;
      const p = pop.current;
      if (!p) return;
      if (at) {
        p.style.width = `${fitWidth(p, minWidth)}px`;
        return placeAtPoint(p, at.x, at.y);
      }
      if (!a) return;
      const r = a.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return onClose();
      p.style.width = `${fitWidth(p, Math.max(minWidth, a.offsetWidth))}px`;
      const size = { width: p.offsetWidth, height: p.offsetHeight };
      const spot = placeUnder(r, size, "auto", undefined, below.current ?? undefined);
      below.current ??= spot.below;
      p.style.left = `${spot.left}px`;
      p.style.top = `${spot.top}px`;
    };
    // A menu opened at the pointer belongs to that spot, so scrolling closes it.
    const onScroll = at ? onClose : place;
    place();
    addEventListener("scroll", onScroll, { capture: true, passive: true });
    addEventListener("resize", place);
    return () => {
      removeEventListener("scroll", onScroll, { capture: true });
      removeEventListener("resize", place);
    };
  }, [anchor, minWidth, onClose, at]);

  useEffect(() => {
    const p = pop.current;
    const first =
      p?.querySelector<HTMLElement>('[aria-checked="true"]') ??
      p?.querySelector<HTMLElement>(".w-mi:not([disabled])") ??
      p?.querySelector<HTMLElement>("button");
    first?.focus();
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!insideLayer(pop.current, target) && !anchor?.current?.contains(target)) onClose();
    };
    addEventListener("pointerdown", onPointer, true);
    return () => removeEventListener("pointerdown", onPointer, true);
  }, [anchor, onClose]);

  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      anchor?.current?.focus();
      return;
    }
    onKeyDown?.(e);
  };

  return createPortal(
    // Keys are handled here for every item inside; the items themselves are the focusable controls.
    <div ref={pop} role={role} aria-label={label} className={cx("w w-pop", className)} onKeyDown={keys}>
      {children}
    </div>,
    document.body,
  );
}
