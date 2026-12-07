import { placeUnder, type PopAlign } from "../../lib/place";
import { insideLayer, useLayer } from "../../lib/layers";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { cx } from "../../lib/cx";
import { useControllable } from "../../lib/useControllable";
import { Menu, Notice, type MenuProps, type NoticeProps } from "../Overlays/Overlays";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/* ---------- Split pane ---------- */
// Behaviour checked against shadcn Resizable and the ARIA window-splitter pattern (Base UI 1.9.0 has no splitter).

export interface SplitPaneProps {
  /** The resizable side. */
  side: ReactNode;
  /** The rest. */
  children: ReactNode;
  /** Which edge the resizable side sits on. */
  position?: "left" | "right";
  /** The side's width in px. Pass this to control it from outside. */
  size?: number;
  defaultSize?: number;
  onSizeChange?: (size: number) => void;
  min?: number;
  max?: number;
  /** What the divider resizes, for screen readers: "Left panel". */
  label: string;
  /** Called with true when a pointer drag on the divider starts and false when it ends. */
  onDragChange?: (dragging: boolean) => void;
  className?: string;
}

/**
 * Two areas with a divider you can drag, or move with the arrow keys, to resize one of them. Home and End jump to
 * the limits; a double-click on the divider puts the side back to its default size.
 */
export function SplitPane({
  side,
  children,
  position = "left",
  size,
  defaultSize = 248,
  onSizeChange,
  min = 180,
  max = 480,
  label,
  onDragChange,
  className,
}: SplitPaneProps) {
  const [width, setWidth] = useControllable(size, defaultSize, onSizeChange);
  const drag = useRef<{ x: number; from: number } | null>(null);
  const clamp = (n: number) => Math.max(min, Math.min(max, Math.round(n)));
  const sign = position === "left" ? 1 : -1;
  const sideId = useId();

  const divider = (
    // A window splitter is focusable and takes arrow keys, per the ARIA pattern.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-controls={sideId}
      aria-valuenow={width}
      aria-valuemin={min}
      aria-valuemax={max}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className="w-split-bar"
      onKeyDown={(e) => {
        const by = e.shiftKey ? 48 : 16;
        const next =
          e.key === "ArrowRight"
            ? width + sign * by
            : e.key === "ArrowLeft"
              ? width - sign * by
              : e.key === "Home"
                ? min
                : e.key === "End"
                  ? max
                  : null;
        if (next === null) return;
        e.preventDefault();
        setWidth(clamp(next));
      }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        drag.current = { x: e.clientX, from: width };
        onDragChange?.(true);
      }}
      onPointerMove={(e) => {
        if (drag.current) setWidth(clamp(drag.current.from + sign * (e.clientX - drag.current.x)));
      }}
      onPointerUp={() => {
        if (!drag.current) return;
        drag.current = null;
        onDragChange?.(false);
      }}
      onPointerCancel={() => {
        if (!drag.current) return;
        drag.current = null;
        onDragChange?.(false);
      }}
      onDoubleClick={() => setWidth(clamp(defaultSize))}
    />
  );
  const sidePane = (
    <div id={sideId} className="w-split-side" style={{ width }}>
      {side}
    </div>
  );
  return (
    <div className={cx("w-split", className)}>
      {position === "left" ? (
        <>
          {sidePane}
          {divider}
          <div className="w-split-main">{children}</div>
        </>
      ) : (
        <>
          <div className="w-split-main">{children}</div>
          {divider}
          {sidePane}
        </>
      )}
    </div>
  );
}

/* ---------- Popover ---------- */
// Ported against Base UI 1.9.0 (@base-ui/react popover) and shadcn's Popover page.

/** The next control after `from` in the page's Tab order, leaving out anything inside `skip`. */
function nextFocusable(from: HTMLElement | null, skip: HTMLElement | null): HTMLElement | null {
  if (!from) return null;
  const all = [...document.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !skip?.contains(el));
  const at = all.indexOf(from);
  return at === -1 ? null : (all[at + 1] ?? null);
}

export interface PopoverProps {
  /** The control it hangs from. It gets aria-expanded and aria-controls while the popover is open. */
  anchor: RefObject<HTMLElement | null>;
  onClose: () => void;
  /** What it is, for screen readers: "Share". */
  label: string;
  children: ReactNode;
  /** Which edge of the anchor it lines up with: by default, the near one (the left in the window's left half). */
  align?: PopAlign;
  className?: string;
}

/**
 * A floating surface for anything richer than a menu: a form, a status summary. It stays attached to its
 * anchor, below it or above it when there is no room, and inside the window. Focus moves in when it opens and back
 * to the anchor when it closes; it closes on Escape, a click outside, or Tab past its last control.
 */
export function Popover({ anchor, onClose, label, children, align = "auto", className }: PopoverProps) {
  const pop = useRef<HTMLDivElement>(null);
  const id = useId();
  // Where focus goes when it closes: the anchor, or the control after it when Tab leaves the popover.
  const leaveTo = useRef<HTMLElement | null>(null);
  useLayer();

  useLayoutEffect(() => {
    const place = () => {
      const a = anchor.current;
      const p = pop.current;
      if (!a || !p) return;
      const at = placeUnder(
        a.getBoundingClientRect(),
        { width: p.offsetWidth, height: p.offsetHeight },
        align,
      );
      p.style.left = `${at.left}px`;
      p.style.top = `${at.top}px`;
    };
    place();
    addEventListener("scroll", place, { capture: true, passive: true });
    addEventListener("resize", place);
    // Content that loads or opens after the popover does (a list, an expanded row) changes its size: placed again,
    // it stays whole on screen instead of growing past the window's edge.
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(place);
    if (pop.current) observer?.observe(pop.current);
    return () => {
      removeEventListener("scroll", place, { capture: true });
      removeEventListener("resize", place);
      observer?.disconnect();
    };
  }, [anchor, align]);

  useLayoutEffect(() => {
    // The anchor says it is open and which popover it opened, as Base UI's trigger does.
    const a = anchor.current;
    const p = pop.current;
    if (a && !a.hasAttribute("aria-haspopup")) a.setAttribute("aria-haspopup", "dialog");
    a?.setAttribute("aria-expanded", "true");
    a?.setAttribute("aria-controls", id);
    return () => {
      a?.setAttribute("aria-expanded", "false");
      a?.removeAttribute("aria-controls");
      // This runs before the popover leaves the page. Focus inside it (or already lost) goes back to the anchor;
      // focus a click outside put somewhere else stays there.
      const now = document.activeElement;
      if (!now || now === document.body || p?.contains(now))
        (leaveTo.current ?? a)?.focus({ preventScroll: true });
    };
  }, [anchor, id]);

  useEffect(() => {
    // What it holds can name what comes first with data-autofocus (the value editor's code); else the first control.
    (
      pop.current?.querySelector<HTMLElement>("[data-autofocus]") ??
      pop.current?.querySelector<HTMLElement>(FOCUSABLE)
    )?.focus();
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!insideLayer(pop.current, target) && !anchor.current?.contains(target)) onClose();
    };
    addEventListener("pointerdown", onPointer, true);
    return () => removeEventListener("pointerdown", onPointer, true);
  }, [anchor, onClose]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      return onClose();
    }
    if (e.key !== "Tab") return;
    // Tab past the last control goes on to the control after the anchor; ⇧Tab before the first goes back to it.
    const items = [...(pop.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
    const edge = e.shiftKey ? items[0] : items[items.length - 1];
    if (edge && document.activeElement !== edge) return;
    e.preventDefault();
    leaveTo.current = e.shiftKey ? null : nextFocusable(anchor.current, pop.current);
    onClose();
  };

  return createPortal(
    // Escape and Tab are caught here for anything focused inside.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      ref={pop}
      id={id}
      role="dialog"
      aria-label={label}
      className={cx("w w-pop w-popover", className)}
      onKeyDown={onKeyDown}
    >
      {children}
    </div>,
    document.body,
  );
}

/* ---------- Context menu ---------- */
// Ported against Base UI 1.9.0 (@base-ui/react context-menu) and shadcn's Context Menu page.

export interface ContextMenuProps extends Pick<MenuProps, "items" | "onSelect" | "label"> {
  /** The area that answers a right-click, and ⇧F10 or the menu key on whatever is focused inside it. */
  children: ReactNode;
  className?: string;
}

/**
 * A menu that opens where you right-click inside its children, or under the focused control when ⇧F10 or the menu
 * key is pressed. It is a Menu with `at`: kept on screen, closed by Escape, Tab, a click outside or a scroll, and
 * focus goes back to what had it.
 */
export function ContextMenu({ items, onSelect, label, children, className }: ContextMenuProps) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const back = useRef<HTMLElement | null>(null);
  const keyedAt = useRef(-Infinity);
  const open = (x: number, y: number) => {
    const now = document.activeElement;
    back.current = now instanceof HTMLElement && now !== document.body ? now : null;
    setAt({ x, y });
  };
  const close = useCallback(() => {
    setAt(null);
    back.current?.focus({ preventScroll: true });
    back.current = null;
  }, []);
  return (
    // The area itself is not a control: it passes ⇧F10 and the menu key on from whatever is focused inside it.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className={className}
      onContextMenu={(e) => {
        // Only the area's own page content: a right-click on the open menu (drawn elsewhere) bubbles here too.
        if (!e.currentTarget.contains(e.target as Node)) return;
        e.preventDefault();
        // A browser that also sends contextmenu for the key already handled below opens nothing twice.
        if (performance.now() - keyedAt.current < 1000) return;
        open(e.clientX, e.clientY);
      }}
      onKeyDown={(e) => {
        if (!(e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey))) return;
        if (!e.currentTarget.contains(e.target as Node)) return;
        e.preventDefault();
        keyedAt.current = performance.now();
        const r = (e.target as HTMLElement).getBoundingClientRect();
        open(r.left, r.bottom);
      }}
    >
      {children}
      {at && <Menu label={label} items={items} at={at} onClose={close} onSelect={onSelect} minWidth={280} />}
    </div>
  );
}

/* ---------- Modal ---------- */
// Ported against Base UI 1.9.0 (@base-ui/react dialog and alert-dialog) and shadcn's Dialog and Alert Dialog pages.

/* The page under an open modal neither scrolls nor takes focus or clicks. Nested modals share one lock. */
let scrollLocks = 0;
let unlockScroll = () => {};

function lockScroll(): () => void {
  if (scrollLocks++ === 0) {
    const html = document.documentElement;
    const { overflow, paddingRight } = html.style;
    // A classic scroll bar's width is kept as padding, so the page does not shift when it disappears.
    const bar = html.clientWidth > 0 ? innerWidth - html.clientWidth : 0;
    html.style.overflow = "hidden";
    if (bar > 0) html.style.paddingRight = `${bar}px`;
    unlockScroll = () => {
      html.style.overflow = overflow;
      html.style.paddingRight = paddingRight;
    };
  }
  return () => {
    if (--scrollLocks === 0) unlockScroll();
  };
}

/**
 * Makes everything on the page inert except `keep`, layers opened after it, and live regions (so a notice is still
 * read out and can be dismissed). Returns a function that undoes it.
 */
function inertOthers(keep: HTMLElement): () => void {
  const kept = [keep, ...document.querySelectorAll<HTMLElement>("[aria-live]")];
  const onPath = new Set<Element>();
  for (const el of kept) for (let n = el.parentElement; n; n = n.parentElement) onPath.add(n);
  const marked: Element[] = [];
  const walk = (parent: Element) => {
    for (const child of parent.children) {
      if (kept.includes(child as HTMLElement) || child.matches("script, style, link")) continue;
      if (onPath.has(child)) walk(child);
      else if (!child.hasAttribute("inert")) {
        child.setAttribute("inert", "");
        marked.push(child);
      }
    }
  };
  walk(document.body);
  return () => {
    for (const el of marked) el.removeAttribute("inert");
  };
}

export interface ModalProps {
  onClose: () => void;
  /** Usually a Dialog. */
  children: ReactNode;
  /** Whether a click on the backdrop closes it. Turn off for anything that would lose typed work. */
  dismissOnBackdrop?: boolean;
  /**
   * An alert: a click on the backdrop never closes it, and focus starts on the safe action (the one marked
   * `data-autofocus`, usually Cancel). On by itself when the child has role="alertdialog".
   */
  alert?: boolean;
}

/**
 * Puts its child over a dimmed backdrop and keeps the keyboard inside it: focus starts on the element marked
 * `data-autofocus`, else the first control; Tab cycles within; Escape closes; the page behind neither scrolls nor
 * takes focus; and focus returns to wherever it was.
 */
export function Modal({ onClose, children, dismissOnBackdrop = true, alert = false }: ModalProps) {
  const scrim = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useLayer();

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const unlock = lockScroll();
    const release = scrim.current ? inertOthers(scrim.current) : () => {};
    (
      box.current?.querySelector<HTMLElement>("[data-autofocus]") ??
      box.current?.querySelector<HTMLElement>(FOCUSABLE)
    )?.focus();
    return () => {
      release();
      unlock();
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      return onClose();
    }
    if (e.key !== "Tab") return;
    const items = [...(box.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return e.preventDefault();
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    // The backdrop takes the click that dismisses; keys are handled for everything inside.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      ref={scrim}
      className="w w-scrim"
      onKeyDown={onKeyDown}
      // A press on the backdrop leaves focus inside the dialog rather than dropping it on the page.
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) e.preventDefault();
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget || !dismissOnBackdrop) return;
        // An alert dialog is answered with one of its buttons, never by clicking past it.
        if (alert || box.current?.querySelector('[role="alertdialog"]')) return;
        onClose();
      }}
    >
      <div ref={box} className="w-scrim-box">
        {children}
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Notice stack ---------- */
// Ported against Base UI 1.9.0 (@base-ui/react toast) and shadcn's Sonner page.

export interface StackedNotice extends Omit<NoticeProps, "onDismiss"> {
  id: string;
  /** How long it stays, in ms. Defaults to 4.5 s, or 9 s for errors. 0 keeps it until dismissed. */
  duration?: number;
}

/** Holds the notices on screen: `push` adds one and returns its id, `dismiss` removes one. */
export function useNotices() {
  const [notices, setNotices] = useState<StackedNotice[]>([]);
  const counter = useRef(0);
  const push = useCallback((notice: Omit<StackedNotice, "id">) => {
    const id = `notice-${++counter.current}`;
    setNotices((list) => [...list, { ...notice, id }]);
    return id;
  }, []);
  const dismiss = useCallback((id: string) => setNotices((list) => list.filter((n) => n.id !== id)), []);
  return { notices, push, dismiss };
}

function TimedNotice({
  notice,
  paused,
  onDismiss,
}: {
  notice: StackedNotice;
  paused: boolean;
  onDismiss: (id: string) => void;
}) {
  const { id, duration, ...rest } = notice;
  const stay = duration ?? (notice.tone === "ok" || notice.tone === undefined ? 4500 : 9000);
  // A pause keeps the time left, as Base UI's toasts do, rather than starting the time again.
  const left = useRef(stay);
  useEffect(() => {
    if (paused || stay === 0) return;
    const started = Date.now();
    const timer = setTimeout(() => onDismiss(id), left.current);
    return () => {
      clearTimeout(timer);
      left.current = Math.max(0, left.current - (Date.now() - started));
    };
  }, [paused, stay, id, onDismiss]);
  return (
    <div data-notice={id}>
      <Notice {...rest} onDismiss={() => onDismiss(id)} />
    </div>
  );
}

/** Whether focus on `el` came from the keyboard, so a click on a notice's button does not hold it there for good. */
function focusVisible(el: Element): boolean {
  try {
    return el.matches(":focus-visible");
  } catch {
    return true;
  }
}

export interface NoticeStackProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** The notices, each leaving after its time. Or give `children` instead. */
  notices?: readonly StackedNotice[];
  /** Removes a notice from `notices`. */
  onDismiss?: (id: string) => void;
  /**
   * What to stack in place of `notices`, when the owner decides how long each stays: a Notice, and anything that
   * must sit with it (the app's still of the live page, which stands in while the notice covers it).
   */
  children?: ReactNode;
  /** Pinned to the window's bottom-right corner, or laid out in place. */
  placement?: "corner" | "inline";
  /** How many of `notices` show at once, newest kept; older ones wait their turn. 0 shows all. */
  limit?: number;
  /** The region's name for screen readers. */
  label?: string;
}

/**
 * Notices stacked newest last, nearest the corner. Each of `notices` leaves after its time, but no time passes
 * while the pointer or keyboard focus is in the stack or the window is in the background; `children` stay until
 * their owner removes them. F6 moves focus to the stack, and Escape dismisses the focused notice.
 */
export function NoticeStack({
  notices = [],
  onDismiss,
  children,
  placement = "corner",
  limit = 3,
  label = "Notifications",
  className,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
  onKeyDown,
  ...rest
}: NoticeStackProps) {
  const box = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [away, setAway] = useState(false);
  // What had focus before F6 brought it here, to go back to when the last notice goes.
  const back = useRef<HTMLElement | null>(null);
  const dismiss = useCallback((id: string) => onDismiss?.(id), [onDismiss]);
  const shown = limit > 0 ? notices.slice(-limit) : notices;
  const empty = (children === undefined || children === null) && shown.length === 0;

  useEffect(() => {
    const blur = () => setAway(true);
    const focus = () => setAway(false);
    addEventListener("blur", blur);
    addEventListener("focus", focus);
    return () => {
      removeEventListener("blur", blur);
      removeEventListener("focus", focus);
    };
  }, []);

  useEffect(() => {
    if (empty) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      const el = box.current;
      if (e.key !== "F6" || !el || el.contains(document.activeElement)) return;
      e.preventDefault();
      const now = document.activeElement;
      back.current = now instanceof HTMLElement && now !== document.body ? now : null;
      el.focus({ preventScroll: true });
      setFocused(true);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [empty]);

  return (
    // The stack is a live region; F6 focuses it and Escape dismisses the notice focused inside it.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      ref={box}
      role="region"
      aria-label={label}
      aria-live="polite"
      aria-relevant="additions text"
      tabIndex={-1}
      className={cx("w-notices", placement === "corner" && "corner", className)}
      onPointerEnter={(e) => {
        setHovered(true);
        onPointerEnter?.(e);
      }}
      onPointerLeave={(e) => {
        setHovered(false);
        onPointerLeave?.(e);
      }}
      onFocus={(e) => {
        if (e.target === e.currentTarget || focusVisible(e.target)) setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
        onBlur?.(e);
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.key !== "Escape" || e.defaultPrevented) return;
        const item = (e.target as HTMLElement).closest<HTMLElement>("[data-notice]");
        const id = item?.dataset.notice;
        if (!item || !id) return;
        e.stopPropagation();
        // Focus moves to the next notice, else the one before, else back where it was before F6.
        const items = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-notice]")];
        const at = items.indexOf(item);
        const next = items[at + 1] ?? items[at - 1];
        const to =
          next?.querySelector<HTMLElement>(FOCUSABLE) ?? (back.current?.isConnected ? back.current : null);
        to?.focus({ preventScroll: true });
        dismiss(id);
      }}
      {...rest}
    >
      {children ??
        shown.map((n) => (
          <TimedNotice key={n.id} notice={n} paused={hovered || focused || away} onDismiss={dismiss} />
        ))}
    </div>
  );
}
