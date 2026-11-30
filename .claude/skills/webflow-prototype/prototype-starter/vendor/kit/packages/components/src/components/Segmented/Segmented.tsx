// Behaviour checked against Base UI's Toggle Group and Tabs (@base-ui/react 1.9.0): one Tab stop, arrows that wrap,
// Home and End, disabled options skipped.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { cx } from "../../lib/cx";
import { rovingIndex } from "../../lib/roving";
import { useControllable } from "../../lib/useControllable";
import type { IconName } from "../../icons";
import { Icon } from "../Icon/Icon";
import { Tooltip } from "../Overlays/Overlays";
import { Swatch } from "../Inspector/Inspector";

export interface SegmentedOption<T extends string = string> {
  value: T;
  /** The visible text. Leave it out for an icon-only option, and give `title`. */
  label?: string;
  icon?: IconName;
  /** A quiet number after the label, for filters. */
  count?: number;
  /** The name of an icon-only option, for the tooltip and screen readers. */
  title?: string;
  /** Its shortcut, shown in the tooltip after its name: ["alt", "1"]. */
  keys?: readonly string[];
  /** A quiet word or number before the label: a font weight's 400. */
  prefix?: string;
  /** The option's own look, for a preview: a font weight drawn in its font. */
  style?: CSSProperties;
  /** A colour swatch before the label, for an option that is a colour (a colour variable). */
  swatch?: string;
  /** Can't be chosen now. The arrow keys skip it. */
  disabled?: boolean;
}

export interface SegmentedProps<T extends string = string> {
  options: readonly SegmentedOption<T>[];
  /** The selected option. Pass this to control it from outside. */
  value?: T;
  /** The option selected at first when the control manages itself. Defaults to the first. */
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  /** The group's name for screen readers. */
  label: string;
  /** Icons only, stretched to the full width, or the small one for section headers. */
  variant?: "default" | "icons" | "full" | "mini";
  /**
   * "equal" (the default): every option one width while that fits. "active": only the selected option shows its
   * label; the others are icon-only squares, named in a tooltip with their shortcut (the toolbar's lenses, LAYOUT §3).
   */
  widths?: "equal" | "active";
  /**
   * Options wrap onto more lines when they don't fit, each its own width (or the columns the className sets): a
   * set of values to pick from in a narrow popover (a value's preset, a font's weights).
   */
  wrap?: boolean;
  /**
   * "tabs" (the default): a tablist that switches views. "radio": a radiogroup that picks a value, for a setting
   * rather than a view.
   */
  semantics?: "tabs" | "radio";
  className?: string;
}

/** Switch between two to five views. The selected option sits on a raised thumb that glides to it. */
export function Segmented<T extends string = string>({
  options,
  value,
  defaultValue,
  onValueChange,
  label,
  variant = "default",
  widths = "equal",
  wrap = false,
  semantics = "tabs",
  className,
}: SegmentedProps<T>) {
  const [selected, setSelected] = useControllable(
    value,
    defaultValue ?? (options[0]?.value as T),
    onValueChange,
  );
  const root = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const [ready, setReady] = useState(false);
  // Options are all one width when that fits; otherwise each takes its own width plus the same padding.
  const [fit, setFit] = useState(false);
  const fitAt = useRef(0);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || wrap) return;
    const px = (v: string) => parseFloat(v) || 0;
    const check = () => {
      const buttons = [...el.querySelectorAll<HTMLElement>(":scope > button")];
      if (buttons.length < 2) return;
      // Each option's natural width: its content, measured apart from any stretching, plus its padding.
      const range = document.createRange();
      // Without layout (a test environment) there is nothing to measure, so the widths stay equal.
      if (typeof range.getBoundingClientRect !== "function") return;
      const natural = buttons.map((b) => {
        range.selectNodeContents(b);
        const cs = getComputedStyle(b);
        return range.getBoundingClientRect().width + px(cs.paddingLeft) + px(cs.paddingRight);
      });
      const cs = getComputedStyle(el);
      const chrome = px(cs.paddingLeft) + px(cs.paddingRight) + px(cs.columnGap) * (buttons.length - 1);
      const equal = Math.max(...natural) * buttons.length + chrome;
      const parent = el.parentElement;
      const pcs = parent ? getComputedStyle(parent) : null;
      const room = el.classList.contains("full")
        ? el.clientWidth
        : parent && pcs
          ? parent.clientWidth - px(pcs.paddingLeft) - px(pcs.paddingRight)
          : Infinity;
      const squeezed = buttons.some((b, i) => b.offsetWidth + 0.5 < (natural[i] ?? 0));
      setFit((was) => {
        if (!was) {
          if (equal <= room + 0.5 && !squeezed) return false;
          fitAt.current = room;
          return true;
        }
        // Back to equal widths only once there is more room than when it stopped fitting.
        return !(equal <= room + 0.5 && room > fitAt.current + 0.5);
      });
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    if (el.parentElement) observer.observe(el.parentElement);
    return () => observer.disconnect();
  }, [options, variant, wrap]);

  // Place the thumb under the selected option, and again whenever the control changes size (fonts loading,
  // a count changing). The first placement is not animated.
  useLayoutEffect(() => {
    const el = root.current;
    const t = thumb.current;
    if (!el || !t) return;
    const place = () => {
      const on = el.querySelector<HTMLElement>(":scope > button.on");
      if (!on) return;
      if (widths === "active") {
        // The segments resize while a switch animates, so measuring them would make the thumb shrink and then grow.
        // Place it from each segment's final width instead (set inline by the owner, e.g. LensSwitch), so it goes
        // straight to its final place and size.
        const px = (v: string) => parseFloat(v) || 0;
        const cs = getComputedStyle(el);
        const buttons = [...el.querySelectorAll<HTMLElement>(":scope > button")];
        const final = (b: HTMLElement) => px(b.style.width) || b.offsetWidth;
        let left = px(cs.paddingLeft);
        for (const b of buttons) {
          if (b === on) break;
          left += final(b) + px(cs.columnGap);
        }
        t.style.left = `${left}px`;
        t.style.width = `${final(on)}px`;
        return;
      }
      t.style.left = `${on.offsetLeft}px`;
      t.style.width = `${on.offsetWidth}px`;
      // Wrapped onto more lines, the thumb follows the option's line too.
      if (wrap) {
        t.style.top = `${on.offsetTop}px`;
        t.style.height = `${on.offsetHeight}px`;
      }
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(el);
    // In "active" mode the owner sets the segments' final widths after this runs: place again when it does.
    const styles = new MutationObserver(place);
    if (widths === "active")
      for (const b of el.querySelectorAll(":scope > button"))
        styles.observe(b, { attributeFilter: ["style"] });
    const frame = requestAnimationFrame(() => setReady(true));
    return () => {
      observer.disconnect();
      styles.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [selected, options, fit, wrap, widths]);

  // An icon-only option names itself in a tooltip below it: after the pointer rests, or at once on keyboard focus.
  const [tip, setTip] = useState<{ index: number; left: number } | null>(null);
  const tipTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(tipTimer.current), []);
  const showTip = (index: number, el: HTMLElement, delay: number) => {
    clearTimeout(tipTimer.current);
    const at = { index, left: el.offsetLeft + el.offsetWidth / 2 };
    if (delay) tipTimer.current = setTimeout(() => setTip(at), delay);
    else setTip(at);
  };
  const hideTip = () => {
    clearTimeout(tipTimer.current);
    setTip(null);
  };

  // Arrow keys move the selection among the options that can be chosen, so the whole control is one Tab stop.
  const enabled = options.filter((o) => !o.disabled);
  const stop = enabled.find((o) => o.value === selected) ?? enabled[0];
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const current = enabled.findIndex((o) => o.value === selected);
    // From no selection, the left arrow goes to the last option, as the right one goes to the first.
    const back = e.key === "ArrowLeft" || e.key === "ArrowUp";
    const next = rovingIndex(e.key, current === -1 && back ? 0 : current, enabled.length);
    const option = next === null ? undefined : enabled[next];
    if (!option) return;
    e.preventDefault();
    setSelected(option.value);
    root.current?.querySelectorAll<HTMLElement>(":scope > button")[options.indexOf(option)]?.focus();
  };

  return (
    <div
      ref={root}
      role={semantics === "radio" ? "radiogroup" : "tablist"}
      aria-label={label}
      className={cx(
        "w-seg",
        variant !== "default" && variant,
        fit && widths === "equal" && !wrap && "fit",
        wrap && "wrap",
        widths === "active" && "active-label",
        ready && "ready",
        className,
      )}
    >
      <span
        ref={thumb}
        className="thumb"
        aria-hidden="true"
        style={ready ? undefined : { transition: "none" }}
      />
      {options.map((o, i) => {
        const on = o.value === selected;
        // An option without a visible label names itself in a tooltip: icon-only ones, and in "active" mode the
        // ones not selected.
        const hidden = widths === "active" && !on;
        const named = (!o.label && o.title) || (hidden && o.label) ? true : null;
        return (
          <button
            key={o.value}
            type="button"
            role={semantics === "radio" ? "radio" : "tab"}
            aria-selected={semantics === "radio" ? undefined : on}
            aria-checked={semantics === "radio" ? on : undefined}
            aria-label={
              o.label && !hidden ? (o.prefix ? `${o.prefix} ${o.label}` : undefined) : (o.title ?? o.label)
            }
            disabled={o.disabled}
            // One Tab stop: the selected option, or the first that can be chosen when the value is none of them.
            tabIndex={o === stop ? 0 : -1}
            className={cx(on && "on")}
            style={o.style}
            onKeyDown={onKeyDown}
            onClick={() => {
              hideTip();
              setSelected(o.value);
            }}
            onPointerEnter={named ? (e) => showTip(i, e.currentTarget, 400) : undefined}
            onPointerLeave={named ? hideTip : undefined}
            onFocus={named ? (e) => showTip(i, e.currentTarget, 0) : undefined}
            onBlur={named ? hideTip : undefined}
          >
            {o.icon && <Icon name={o.icon} size={14} />}
            {o.swatch && <Swatch color={o.swatch} />}
            {o.prefix && <span className="pre tx">{o.prefix}</span>}
            {o.label && <span className="tx">{o.label}</span>}
            {o.count != null && <span className="n tx">{o.count}</span>}
          </button>
        );
      })}
      {tip && (options[tip.index]?.title ?? options[tip.index]?.label) && (
        <Tooltip
          className="w-seg-tip"
          style={{ left: tip.left }}
          text={options[tip.index]?.title ?? options[tip.index]?.label ?? ""}
          keys={options[tip.index]?.keys}
          keysAs="inline"
        />
      )}
    </div>
  );
}
