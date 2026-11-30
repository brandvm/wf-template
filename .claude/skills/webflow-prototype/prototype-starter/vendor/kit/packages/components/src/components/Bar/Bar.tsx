// The bars' own parts: the open clients (ClientTabs, in the title bar), how you look at one (LensSwitch, at the
// toolbar's left end), and you (AccountMenu, at its right); and the rail of panels beside the left panel (Rail).
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type WheelEvent,
} from "react";
import { cx } from "../../lib/cx";
import type { IconName } from "../../icons";
import { Avatar } from "../Avatar/Avatar";
import { Icon } from "../Icon/Icon";
import { IconButton } from "../IconButton/IconButton";
import { Menu, MenuItem, MenuLabel } from "../Overlays/Overlays";
import { Segmented } from "../Segmented/Segmented";
import { Dot, type Tone } from "../Status/Status";
import { bezierAt } from "../Controls/easing";
import { flarePath, tabShape } from "./tabShape";

export interface OpenClient {
  id: string;
  name: string;
  /**
   * Its push dot: green when its last save reached the link, blue while one is pushing, amber when one waits or
   * needs you, red when one failed.
   */
  tone?: Tone;
}

export interface ClientTabsProps {
  /** Open clients, in order: ⌘1 to ⌘9 go to the first nine. */
  tabs: readonly OpenClient[];
  /** The client the window shows, or null on Home and Settings. */
  active: string | null;
  onSelect?: (id: string) => void;
  /** Closes a client: its close button, a middle-click, or Delete on its tab. */
  onClose?: (id: string) => void;
  /**
   * Called with the clients in their new order after a tab is dragged sideways, or moved with Option-Shift-Left
   * and Right. Without it, tabs stay where they are.
   */
  onReorder?: (ids: string[]) => void;
  /** "+": Home, to open another client or add one. */
  onAdd?: () => void;
  /** The "+" button's name. */
  addLabel?: string;
}

/** How far a press must move before it is a drag (and only then takes the pointer). */
const DRAG_START = 4;
/** The app's standard curve and its longest control motion, for the strip's scroll from a chevron. */
const EASE = [0.64, 0.05, 0, 1] as const;
const SLIDE_MS = 200;

/** Whether the person asked for less motion: then the shape and the strip move at once. */
const still = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A tab's element in the strip, by client id. */
const tabIn = (el: HTMLElement, id: string) =>
  el.querySelector<HTMLElement>(`[data-tab="${CSS.escape(id)}"]`)?.closest<HTMLElement>(".w-tab") ?? null;

/** A tab's span in the strip's scrolled content, where the shape is placed: fractional, as the browser lays it out. */
function spanIn(el: HTMLElement, tab: HTMLElement) {
  const s = el.getBoundingClientRect();
  const t = tab.getBoundingClientRect();
  const left = t.left - s.left - el.clientLeft + el.scrollLeft;
  return { left, right: left + t.width, width: t.width, height: t.height };
}

/** A length token as the strip resolves it (the density decides it), or a fallback where styles aren't loaded. */
function token(el: HTMLElement, name: string, fallback: number) {
  const v = parseFloat(getComputedStyle(el).getPropertyValue(name));
  return Number.isFinite(v) ? v : fallback;
}

/** Where the open tab's shape stands and how it is drawn. */
interface Shape {
  x: number;
  width: number;
  radius: number;
  flareStart: number;
  flareEnd: number;
  /** "slide" only when you chose another tab; any other move (a reorder, a resize, a close) is instant. */
  motion: "slide" | "none";
}

const sameSpot = (a: Shape, b: Omit<Shape, "motion">) =>
  a.x === b.x &&
  a.width === b.width &&
  a.radius === b.radius &&
  a.flareStart === b.flareStart &&
  a.flareEnd === b.flareEnd;

/**
 * Where the shape goes under `tab` (nowhere without one), as a state update: unchanged if it is already there, and
 * sliding only when `slide` (you chose another tab) and motion is allowed.
 */
function placeUnder(el: HTMLElement, tab: HTMLElement | null, slide: boolean) {
  if (!tab) return () => null;
  const { left, width, height } = spanIn(el, tab);
  // The shape is the tab's own box: the tabs sit flush with the bar's foot, where the toolbar begins, so it starts at
  // the tab's top (6 down in the 38 px title bar). The toolbar runs on past both ends of the strip, so neither side
  // is ever cut short.
  const top = Math.max(0, el.clientHeight - height);
  const geo = tabShape({
    width,
    height: el.clientHeight - top,
    radius: token(el, "--w-tab-radius", 8),
    flare: token(el, "--w-tab-flare", 8),
  });
  // On whole device pixels, so its straight sides are crisp at 1x and 2x.
  const dpr = window.devicePixelRatio || 1;
  const snap = (n: number) => Math.round(n * dpr) / dpr;
  const next = {
    x: snap(left),
    width: snap(width),
    radius: geo.radius,
    flareStart: geo.left.flare,
    flareEnd: geo.right.flare,
  };
  return (prev: Shape | null): Shape =>
    prev && sameSpot(prev, next) ? prev : { ...next, motion: slide && prev && !still() ? "slide" : "none" };
}

/** One flare at the shape's foot: drawn as SVG, with a pixel under the tab's body so the two never leave a seam. */
function Flare({ size, end = false }: { size: number; end?: boolean }) {
  if (size <= 0) return null;
  return (
    <svg
      className={cx("fl", end && "end")}
      width={size + 1}
      height={size}
      viewBox={`0 0 ${size + 1} ${size}`}
      aria-hidden="true"
    >
      <path d={flarePath(size)} />
    </svg>
  );
}

/**
 * Open clients as tabs in the title bar: each with its push dot, its name and a close button on hover, then "+".
 * A middle-click closes a tab; dragging one sideways reorders them. Each tab is as wide as its name, 96 to 200 px,
 * with Close's room always kept at its end, so it never resizes. Many tabs shrink to 96 px each, then the strip
 * scrolls sideways (the wheel scrolls it too) with "+" pinned after it, and the open tab is kept in view; when tabs
 * are out of view, ‹ and › at the strip's ends scroll it by about a tab.
 *
 * The open tab is one shape behind the tabs (tabShape): the toolbar's surface, merging into it with concave flares,
 * which slides and resizes to the tab you choose in 200 ms. The tabs' text and separators never move for it.
 */
export function ClientTabs({
  tabs,
  active,
  onSelect,
  onClose,
  onReorder,
  onAdd,
  addLabel = "Open another client",
}: ClientTabsProps) {
  const strip = useRef<HTMLDivElement>(null);
  // The tab being dragged, where the pointer went down, and whether it has moved far enough to count as a drag.
  const drag = useRef<{ tab: string; x: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  // The tab (or "+") under the pointer: the separators either side of it hide, as either side of the open tab.
  const [hovered, setHovered] = useState<string | null>(null);
  const ids = tabs.map((t) => t.id);
  const open = active !== null && ids.includes(active);
  const filled = (id: string | undefined) => id !== undefined && (id === active || id === hovered);
  const ADD = "\u0000add";
  /** Whether the separator before the tab (or "+") at `i` hides: its own fill or its left neighbour's marks the edge. */
  const sepHidden = (i: number) => filled(i < ids.length ? ids[i] : ADD) || filled(ids[i - 1]);

  // The open tab's shape, which ends of the strip have tabs out of view, the tab the shape last
  // stood under, and the chevrons' scroll in progress.
  const [shape, setShape] = useState<Shape | null>(null);
  const [more, setMore] = useState({ start: false, end: false });
  const shownUnder = useRef<string | null>(null);
  const tween = useRef(0);
  const order = ids.join("\u0000");

  /** Which ends of the strip have tabs scrolled out of view: each gets its chevron. */
  const updateMore = useCallback(() => {
    const el = strip.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const start = el.scrollLeft > 0.5;
    const end = el.scrollLeft < max - 0.5;
    setMore((m) => (m.start === start && m.end === end ? m : { start, end }));
  }, []);

  // The shape follows the open tab: it slides when you choose another, and moves at once when tabs are reordered,
  // added or closed. Measured before paint, so it never lags a frame behind the tabs.
  useLayoutEffect(() => {
    const el = strip.current;
    if (!el) return;
    const from = shownUnder.current;
    const under = open && active ? tabIn(el, active) : null;
    setShape(placeUnder(el, under, from !== null && open && from !== active));
    shownUnder.current = open ? active : null;
    updateMore();
  }, [open, active, order, updateMore]);

  // And when the strip or a tab changes size (the window, the density, the fonts loading), at once.
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const again = () => {
      setShape(placeUnder(el, open && active ? tabIn(el, active) : null, false));
      updateMore();
    };
    void document.fonts?.ready.then(again);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(again);
    observer.observe(el);
    el.querySelectorAll(".w-tab").forEach((t) => observer.observe(t));
    return () => observer.disconnect();
  }, [open, active, order, updateMore]);

  // A chevron's scroll stops if the strip goes away mid-way.
  useEffect(() => {
    const t = tween;
    return () => cancelAnimationFrame(t.current);
  }, []);

  // The open tab stays in view, clear of the chevrons: when it changes, when tabs come and go, and when the window
  // narrows.
  useEffect(() => {
    const el = strip.current;
    if (!active || !el) return;
    const show = () => {
      const tab = tabIn(el, active);
      if (!tab) return;
      // Only the strip scrolls, never the window: its scroll is set directly rather than with scrollIntoView.
      const { left, right } = spanIn(el, tab);
      const room = token(el, "--w-tab-more", 0);
      const max = Math.max(0, el.scrollWidth - el.clientWidth);
      let to = el.scrollLeft;
      if (left - room < to) to = left - room;
      else if (right + room > to + el.clientWidth) to = right + room - el.clientWidth;
      to = Math.min(max, Math.max(0, to));
      if (Math.abs(to - el.scrollLeft) > 0.5) el.scrollLeft = to;
      updateMore();
    };
    show();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(show);
    observer.observe(el);
    return () => observer.disconnect();
  }, [active, tabs.length, updateMore]);

  /** Scrolls the strip to `to` in 200 ms on the standard curve, or at once with reduced motion. */
  const scrollStrip = (to: number) => {
    const el = strip.current;
    if (!el) return;
    cancelAnimationFrame(tween.current);
    const from = el.scrollLeft;
    if (still() || Math.abs(to - from) < 1) {
      el.scrollLeft = to;
      updateMore();
      return;
    }
    const start = performance.now();
    // Timed from the clock, not the frame's own timestamp, which can predate the press.
    const frame = () => {
      const t = Math.min(1, Math.max(0, (performance.now() - start) / SLIDE_MS));
      el.scrollLeft = from + (to - from) * bezierAt(EASE, t);
      updateMore();
      if (t < 1) tween.current = requestAnimationFrame(frame);
    };
    tween.current = requestAnimationFrame(frame);
  };

  /**
   * A chevron: scrolls by about one tab, so the next tab more than half out of view that way comes fully into view,
   * clear of the chevron.
   */
  const step = (dir: 1 | -1) => {
    const el = strip.current;
    if (!el) return;
    const room = token(el, "--w-tab-more", 0);
    const spans = [...el.querySelectorAll<HTMLElement>(".w-tab")].map((t) => spanIn(el, t));
    const max = Math.max(0, el.scrollWidth - el.clientWidth);
    let to: number;
    if (dir > 0) {
      const edge = el.scrollLeft + el.clientWidth - room;
      const next = spans.find((s) => s.right > edge + s.width / 2);
      to = next ? next.right + room - el.clientWidth : max;
    } else {
      const edge = el.scrollLeft + room;
      const prev = spans.findLast((s) => s.left < edge - s.width / 2);
      to = prev ? prev.left - room : 0;
    }
    scrollStrip(Math.min(max, Math.max(0, to)));
  };

  /** A vertical wheel scrolls the strip sideways, as in a browser's tab strip. */
  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    const el = strip.current;
    if (!el || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    cancelAnimationFrame(tween.current);
    el.scrollLeft += e.deltaY;
    updateMore();
  };

  const moveTab = (tab: string, to: number) => {
    const from = ids.indexOf(tab);
    if (!onReorder || from < 0 || to < 0 || to >= ids.length || to === from) return;
    const next = ids.filter((t) => t !== tab);
    next.splice(to, 0, tab);
    onReorder(next);
  };

  // A press on Close is a close, never the start of a drag.
  const onCloseButton = (e: { target: EventTarget }) => (e.target as Element).closest?.(".x") != null;

  const onTabPointerDown = (tab: string, e: PointerEvent<HTMLDivElement>) => {
    if (!onReorder || e.button !== 0 || onCloseButton(e)) return;
    drag.current = { tab, x: e.clientX, moved: false };
  };

  const onTabPointerMove = (tab: string, e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.tab !== tab) return;
    if (!d.moved) {
      if (Math.abs(e.clientX - d.x) < DRAG_START) return;
      d.moved = true;
      setDragging(tab);
      // Only now, once it is a drag: capturing at pointerdown would take the click from the tab's buttons.
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    // Swap with a neighbour once the pointer passes the middle of it.
    const els = [...(strip.current?.querySelectorAll<HTMLElement>(".w-tab") ?? [])];
    const i = ids.indexOf(tab);
    const middle = (el: HTMLElement | undefined) => {
      const r = el?.getBoundingClientRect();
      return r ? r.left + r.width / 2 : null;
    };
    const next = middle(els[i + 1]);
    const prev = middle(els[i - 1]);
    if (next !== null && e.clientX > next) moveTab(tab, i + 1);
    else if (prev !== null && e.clientX < prev) moveTab(tab, i - 1);
  };

  const endDrag = () => {
    // A click follows pointerup; the click handler reads `moved` and then this is cleared.
    setDragging(null);
    setTimeout(() => (drag.current = null));
  };

  const onTabKeyDown = (tab: string, e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      return onClose?.(tab);
    }
    if (!e.altKey || !e.shiftKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    const target = e.currentTarget;
    moveTab(tab, ids.indexOf(tab) + (e.key === "ArrowRight" ? 1 : -1));
    // Keep focus on the moved tab once it is re-rendered in its new place.
    requestAnimationFrame(() => target.isConnected && target.focus());
  };

  return (
    <div className={cx("w-client-tabs", open && "open", tabs.length === 0 && "empty")}>
      {/* The wrapper takes the wheel, so the strip scrolls under the chevrons too. */}
      <div className="w-tabstrip-wrap" onWheel={onWheel}>
        <div
          ref={strip}
          className="w-tabstrip"
          role="group"
          aria-label="Open clients"
          // The wrapper takes the wheel, so it scrolls over the chevrons too.
          onScroll={updateMore}
        >
          {/* Each tab holds two real buttons, side by side: the tab itself and Close. */}
          {tabs.map(({ id, name, tone }, i) => (
            // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- the drag and middle-click; its buttons are the controls
            <div
              key={id}
              className={cx("w-tab", id === active && "on", dragging === id && "dragging")}
              data-sep={sepHidden(i) ? "hidden" : undefined}
              onPointerEnter={() => setHovered(id)}
              onPointerLeave={() => setHovered((h) => (h === id ? null : h))}
              onPointerDown={(e) => onTabPointerDown(id, e)}
              onPointerMove={(e) => onTabPointerMove(id, e)}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onMouseDown={(e) => {
                // A middle-click closes, as in a browser; it never scrolls.
                if (e.button === 1) e.preventDefault();
              }}
              onAuxClick={(e) => {
                if (e.button === 1) onClose?.(id);
              }}
            >
              <button
                type="button"
                className="w-tab-btn"
                data-tab={id}
                aria-current={id === active ? "page" : undefined}
                title={name}
                onClick={() => {
                  if (!drag.current?.moved) onSelect?.(id);
                }}
                onKeyDown={(e) => onTabKeyDown(id, e)}
              >
                <Dot tone={tone ?? "neutral"} />
                <span className="tx">{name}</span>
              </button>
              {onClose && (
                <IconButton
                  icon="close"
                  size="xs"
                  reveal="hover"
                  className="x"
                  tabIndex={-1}
                  label={`Close ${name}`}
                  onClick={() => onClose(id)}
                />
              )}
            </div>
          ))}
          {/* The open tab's shape: after the tabs in the DOM (so the first tab stays :first-child), drawn behind them. */}
          {shape && (
            <div
              className="w-tab-shape"
              aria-hidden="true"
              data-motion={shape.motion}
              style={{
                transform: `translateX(${shape.x}px)`,
                width: shape.width,
                borderTopLeftRadius: shape.radius,
                borderTopRightRadius: shape.radius,
              }}
            >
              <Flare size={shape.flareStart} />
              <Flare size={shape.flareEnd} end />
            </div>
          )}
        </div>
        {/* The chevrons sit over the strip's ends, with a fade under each, and stay put while it scrolls. */}
        {more.start && (
          <span className="w-tab-more start">
            <IconButton
              icon="chevron-left"
              label="Scroll to earlier tabs"
              tabIndex={-1}
              onClick={() => step(-1)}
            />
          </span>
        )}
        {more.end && (
          <span className="w-tab-more end">
            <IconButton
              icon="chevron-right"
              label="Scroll to later tabs"
              tabIndex={-1}
              onClick={() => step(1)}
            />
          </span>
        )}
      </div>
      {onAdd && (
        // The "+" separator's state sits on a wrapper, so "+" stays a plain IconButton.
        <span
          className="w-tab-add"
          data-sep={tabs.length === 0 || sepHidden(ids.length) ? "hidden" : undefined}
          onPointerEnter={() => setHovered(ADD)}
          onPointerLeave={() => setHovered((h) => (h === ADD ? null : h))}
        >
          <IconButton icon="plus" label={addLabel} onClick={onAdd} />
        </span>
      )}
    </div>
  );
}

export interface Lens<T extends string = string> {
  value: T;
  label: string;
  icon: IconName;
  /** Its shortcut, in the tooltip: ["alt", "1"]. */
  keys?: readonly string[];
}

export interface LensSwitchProps<T extends string = string> {
  lenses: readonly Lens<T>[];
  value: T;
  onValueChange?: (value: T) => void;
  /** Icons only, named in their tooltips, for a narrow window. */
  iconsOnly?: boolean;
}

/** Rounds a width up to the 4 px grid. */
const onGrid = (n: number) => Math.ceil(n / 4 - 0.001) * 4;

/**
 * Design · Site · Code · Figma: how you look at this client's page. Only the active lens shows its label; the
 * others are icon-sized squares, named with their shortcut in a tooltip. The switch keeps one width whichever lens is
 * active: the active lens is always as wide as the widest one, with its icon and label centred, so the tray never
 * grows or shrinks and nothing after it moves. Switching moves the label in 160 ms. In a narrow window all four are
 * squares, which hold still by themselves.
 */
export function LensSwitch<T extends string = string>({
  lenses,
  value,
  onValueChange,
  iconsOnly = false,
}: LensSwitchProps<T>) {
  const wrap = useRef<HTMLSpanElement>(null);
  // The widest lens's width when active, for these labels at this segment height (the density). It only ever grows
  // for the same key, so whichever lens is active, and whenever it was measured (mid-switch, before the fonts), the
  // tray keeps one width.
  const widest = useRef({ key: "", width: 0 });
  // The lenses as drawn: a new set (another kind of site) is measured afresh.
  const set = lenses.map((l) => `${l.value}\u0001${l.icon}\u0001${l.label}`).join("\u0000");

  // Each lens's width when active (its icon and label plus the same padding on both sides, on the 4 px grid), the
  // squares, and the group's width, from the segments as drawn: fonts and the density decide them.
  useLayoutEffect(() => {
    const el = wrap.current;
    const seg = el?.querySelector<HTMLElement>(".w-seg");
    if (!el || !seg) return;
    const buttons = [...seg.querySelectorAll<HTMLElement>(":scope > button")];
    if (iconsOnly) {
      el.style.width = "";
      for (const b of buttons) b.style.width = "";
      return;
    }
    const px = (v: string) => parseFloat(v) || 0;
    let height = 0;
    /** Sets the widths: the active lens (whichever has `.on` now) the widest, the others squares. */
    const apply = () => {
      if (!height || !widest.current.width) return;
      const on = widest.current.width;
      for (const b of buttons) {
        const w = `${b.classList.contains("on") ? on : height}px`;
        if (b.style.width !== w) b.style.width = w;
      }
      const cs = getComputedStyle(seg);
      const room =
        px(cs.paddingLeft) + px(cs.paddingRight) + (buttons.length - 1) * (height + px(cs.columnGap)) + on;
      el.style.width = `${room}px`;
    };
    const measure = () => {
      const square = buttons[0]?.getBoundingClientRect().height ?? 0;
      // Without layout (a test environment) there is nothing to measure.
      if (!square) return;
      height = square;
      // The padding and the room before the label, as the active lens draws them (resolved, so the density counts).
      const on = buttons.find((b) => b.classList.contains("on")) ?? buttons[0];
      const pad = on ? px(getComputedStyle(on).paddingLeft) : 0;
      const onLabel = on?.querySelector<HTMLElement>(".tx");
      const gap = onLabel ? px(getComputedStyle(onLabel).marginLeft) : 0;
      const active = (b: HTMLElement) => {
        const icon = b.querySelector("svg")?.getBoundingClientRect().width ?? 0;
        const label = b.querySelector<HTMLElement>(".tx");
        return onGrid(2 * pad + icon + gap + (label?.scrollWidth ?? 0));
      };
      const key = `${square}\u0000${set}`;
      if (widest.current.key !== key) widest.current = { key, width: 0 };
      widest.current.width = Math.max(widest.current.width, ...buttons.map(active));
      apply();
    };
    measure();
    // Whatever moves the active lens, its widths follow at once, before the next paint.
    const classes = new MutationObserver(apply);
    for (const b of buttons) classes.observe(b, { attributeFilter: ["class"] });
    // Again once the fonts have loaded, and when the density changes the segments' height.
    void document.fonts?.ready.then(measure);
    document.fonts?.addEventListener?.("loadingdone", measure);
    // Measured in the next frame, never inside the observer's own callback: setting widths there would loop it.
    let frame = 0;
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
              if ((buttons[0]?.getBoundingClientRect().height ?? 0) !== height) measure();
            });
          });
    if (buttons[0]) observer?.observe(buttons[0]);
    return () => {
      classes.disconnect();
      observer?.disconnect();
      document.fonts?.removeEventListener?.("loadingdone", measure);
      cancelAnimationFrame(frame);
    };
  }, [value, iconsOnly, set]);

  return (
    <span ref={wrap} className={cx("w-lenses", iconsOnly && "icons")}>
      <Segmented<T>
        label="Lens"
        variant={iconsOnly ? "icons" : "default"}
        widths={iconsOnly ? "equal" : "active"}
        value={value}
        onValueChange={onValueChange}
        options={lenses.map((l) =>
          iconsOnly
            ? { value: l.value, icon: l.icon, title: l.label, keys: l.keys }
            : { value: l.value, icon: l.icon, label: l.label, keys: l.keys },
        )}
      />
    </span>
  );
}

export interface RailItem {
  id: string;
  icon: IconName;
  label: string;
  /** Its shortcut, drawn in the tooltip. */
  keys?: readonly string[];
}

export interface RailProps {
  items: readonly RailItem[];
  /** The panel shown. */
  value: string;
  /** Whether the left panel is open: the active icon is filled only while it is. */
  open: boolean;
  /** A panel's icon: show that panel. */
  onSelect?: (id: string) => void;
  /** The open panel's own icon: collapse the left panel, as in Webflow and VS Code. */
  onCollapse?: () => void;
  /** At the bottom: the client's settings. */
  bottom?: ReactNode;
  label?: string;
}

/** The column of panels beside the left panel. Clicking the open panel's icon collapses it. */
export function Rail({ items, value, open, onSelect, onCollapse, bottom, label = "Panels" }: RailProps) {
  return (
    <nav className="w-rail" aria-label={label}>
      {items.map((it) => {
        const on = open && it.id === value;
        return (
          <IconButton
            key={it.id}
            icon={it.icon}
            label={it.keys ? `${it.label} (${it.keys.join(" ")})` : it.label}
            pressed={on}
            onClick={() => (on ? onCollapse?.() : onSelect?.(it.id))}
          />
        );
      })}
      {bottom && <div className="w-rail-bottom">{bottom}</div>}
    </nav>
  );
}

export interface AccountMenuItem {
  id: string;
  label: string;
  /** Before the label: the service's mark, "github", "webflow", "figma", "claude". */
  icon?: IconName;
  /** Said quietly after it: "samlee", "Not signed in". */
  note?: string;
}

export interface AccountMenuProps {
  /** Your name, for the avatar. */
  name: string;
  /** Your GitHub login, at the top of the menu after the GitHub mark. */
  login?: string;
  items: readonly AccountMenuItem[];
  onSelect?: (id: string) => void;
}

/** You, at the bar's right end: your avatar, with your GitHub login and your accounts in its menu. */
export function AccountMenu({ name, login, items, onSelect }: AccountMenuProps) {
  const [shown, setShown] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setShown(false), []);
  return (
    <>
      <button
        ref={button}
        type="button"
        className="w-you"
        aria-label={`You: ${login ?? name}`}
        aria-haspopup="menu"
        aria-expanded={shown}
        title={login ?? name}
        onClick={() => setShown(!shown)}
      >
        <Avatar name={name} round />
      </button>
      {shown && (
        <Menu anchor={button} onClose={close} label="You" minWidth={240} onSelect={(id) => onSelect?.(id)}>
          {login && (
            <MenuLabel>
              <span className="w-you-login">
                <Icon name="github" size={12} />
                <span className="w-sr">Signed in to GitHub as </span>
                <span className="tx">{login}</span>
              </span>
            </MenuLabel>
          )}
          {items.map((it) => (
            <MenuItem key={it.id} id={it.id} label={it.label} icon={it.icon} note={it.note} />
          ))}
        </Menu>
      )}
    </>
  );
}
