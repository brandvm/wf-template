import {
  Children,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  type RefObject,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { cx } from "../../lib/cx";
import { useLayer } from "../../lib/layers";
import { placeUnder } from "../../lib/place";
import { rovingIndex } from "../../lib/roving";
import { useControllable } from "../../lib/useControllable";
import type { IconName } from "../../icons";
import { Field } from "../Field/Field";
import { Icon } from "../Icon/Icon";
import { Select, type SelectOption } from "../Select/Select";

/* ---------- Number field ---------- */

export interface NumberFieldProps {
  /** The number, or null for no number (shown as `none`, "Auto"). Pass this to control it from outside. */
  value?: number | null;
  defaultValue?: number | null;
  onValueChange?: (value: number) => void;
  min?: number;
  max?: number;
  /** How much one arrow press or one pixel of dragging changes it. Shift multiplies by ten. */
  step?: number;
  /** Decimals kept. By default as many as `step` has. */
  precision?: number;
  /** The unit, after the number: "px", "%". With `units`, the one chosen. */
  unit?: string;
  /** Units to choose from in a menu at the field's end, in menu order: ["px", "rem", "%"]. */
  units?: readonly (string | SelectOption<string>)[];
  /** Called with the unit chosen from the menu. */
  onUnitChange?: (unit: string) => void;
  /** What a null value says, shown and read in place of the number: "Auto". The number can't be typed then. */
  none?: string;
  /**
   * Reads typed text that isn't a plain number ("2rem", "auto"): return true when it was handled. Otherwise a
   * number is read from it, or the text is put back.
   */
  onText?: (text: string) => boolean;
  /** How a screen reader says the value: "24 px". The number by default. */
  valueText?: string;
  /** A short visible label before the number, which is also the handle to drag: "W", "Gap". */
  prefix?: string;
  /** Its name for screen readers. */
  label: string;
  disabled?: boolean;
  className?: string;
}

const decimals = (n: number) => (String(n).split(".")[1] ?? "").length;
const round = (n: number, places: number) => {
  const r = Number(n.toFixed(places));
  return Object.is(r, -0) ? 0 : r;
};

/**
 * A number you can type, step with the arrow keys, or scrub by dragging its label sideways. With `units` its unit
 * is a menu at the end (UnitField builds a CSS length on this).
 */
export function NumberField({
  value,
  defaultValue = 0,
  onValueChange,
  min = -Infinity,
  max = Infinity,
  step = 1,
  precision,
  unit,
  units,
  onUnitChange,
  none,
  onText,
  valueText,
  prefix,
  label,
  disabled,
  className,
}: NumberFieldProps) {
  const [current, setCurrent] = useControllable<number | null>(
    value,
    defaultValue,
    onValueChange as ((v: number | null) => void) | undefined,
  );
  const empty = current === null;
  // While typing, the text may not be a number yet ("-", "1."); it is committed on Enter or on leaving.
  const [draft, setDraft] = useState<string | null>(null);
  const drag = useRef<{ x: number; from: number } | null>(null);
  const places = precision ?? decimals(step);
  const clamp = (n: number) => round(Math.max(min, Math.min(max, n)), places);

  const commit = () => {
    if (draft === null) return;
    const text = draft.trim();
    setDraft(null);
    if (text === "" || onText?.(draft)) return;
    const parsed = Number(text);
    if (Number.isFinite(parsed)) setCurrent(clamp(parsed));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const by = step * (e.shiftKey ? 10 : 1);
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      if (empty) return;
      setDraft(null);
      setCurrent(clamp(current + (e.key === "ArrowUp" ? by : -by)));
    } else if (e.key === "Enter") commit();
    else if (e.key === "Escape" && draft !== null) {
      // Escape drops what was typed; it only closes what the field sits in when there is nothing to drop.
      e.stopPropagation();
      setDraft(null);
    }
  };
  const onScrub = (e: PointerEvent<HTMLSpanElement>) => {
    if (!drag.current) return;
    const by = step * (e.shiftKey ? 10 : 1);
    setCurrent(clamp(drag.current.from + Math.round(e.clientX - drag.current.x) * by));
  };

  return (
    <Field
      bare
      className={cx("w-numfield", units && "units", empty && "none", className)}
      leading={
        prefix && (
          <span
            className="pre"
            title="Drag sideways to change"
            onPointerDown={(e) => {
              if (disabled || empty) return;
              e.preventDefault();
              e.currentTarget.setPointerCapture?.(e.pointerId);
              drag.current = { x: e.clientX, from: current };
            }}
            onPointerMove={onScrub}
            onPointerUp={() => (drag.current = null)}
          >
            {prefix}
          </span>
        )
      }
      trailing={
        units ? (
          <Select
            variant="inline"
            label={`${label} unit`}
            options={units}
            value={unit}
            onValueChange={(u) => {
              setDraft(null);
              onUnitChange?.(u);
            }}
            menuWidth={96}
            menuClassName="w-numfield-units"
            disabled={disabled}
          />
        ) : (
          unit && <span className="unit">{unit}</span>
        )
      }
      role="spinbutton"
      inputMode="decimal"
      aria-label={label}
      aria-valuenow={empty ? undefined : current}
      aria-valuetext={valueText ?? (empty ? none : undefined)}
      aria-valuemin={Number.isFinite(min) ? min : undefined}
      aria-valuemax={Number.isFinite(max) ? max : undefined}
      aria-disabled={empty || undefined}
      readOnly={empty}
      disabled={disabled}
      spellCheck={false}
      value={draft ?? (empty ? (none ?? "") : String(current))}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={onKeyDown}
    />
  );
}

/* ---------- Hex ---------- */

/** "#abc" and "abc123" both become "#AABBCC" / "#ABC123"; anything else is null. */
export function normalizeHex(text: string): string | null {
  const hex = text.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(hex)) return `#${[...hex].map((c) => c + c).join("")}`.toUpperCase();
  if (/^[0-9a-f]{6}$/i.test(hex)) return `#${hex}`.toUpperCase();
  return null;
}

/* ---------- Text area ---------- */

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Grows with its content, up to this many rows; then it scrolls. */
  maxRows?: number;
  /** The fewest rows it shows, however little it holds. Without it, the stylesheet's least height applies. */
  minRows?: number;
  ref?: Ref<HTMLTextAreaElement>;
}

/**
 * Several lines of text. It grows as you type, then scrolls. Ported from shadcn's Textarea (field-sizing: content,
 * read 2026-11-20; Base UI 1.9.0 has no text area), measured in script so the row limits hold in every browser.
 */
export function TextArea({
  maxRows = 8,
  minRows,
  className,
  value,
  defaultValue,
  onChange,
  ref,
  ...rest
}: TextAreaProps) {
  const inner = useRef<HTMLTextAreaElement | null>(null);
  const [text, setText] = useControllable(
    value === undefined ? undefined : String(value),
    String(defaultValue ?? ""),
  );
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const fit = () => {
      const css = getComputedStyle(el);
      const line = parseFloat(css.lineHeight) || 16;
      const px = (k: "paddingTop" | "paddingBottom" | "borderTopWidth" | "borderBottomWidth") =>
        parseFloat(css[k]) || 0;
      // Padding and borders come from the stylesheet (the prompt box's are not the field's); the height set below
      // includes them when the box is sized border-box.
      const pad = px("paddingTop") + px("paddingBottom");
      const box = css.boxSizing === "border-box" ? pad + px("borderTopWidth") + px("borderBottomWidth") : 0;
      el.style.minHeight = minRows === undefined ? "" : `${line * minRows + box}px`;
      el.style.height = "auto";
      const inner = el.scrollHeight - pad;
      const most = line * Math.max(maxRows, minRows ?? 1);
      el.style.height = `${Math.min(inner, most) + box}px`;
      // No scrollbar while it is still growing; one once it has reached its limit.
      el.style.overflowY = inner > most + 0.5 ? "auto" : "hidden";
    };
    fit();
    // Its width changes where its lines wrap, so a narrower window can need more rows.
    if (typeof ResizeObserver === "undefined") return;
    let width = el.offsetWidth;
    const watch = new ResizeObserver(() => {
      if (el.offsetWidth === width) return;
      width = el.offsetWidth;
      fit();
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [text, maxRows, minRows]);
  return (
    <textarea
      ref={(el) => {
        inner.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      className={cx("w-textarea", className)}
      rows={minRows ?? 2}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        onChange?.(e);
      }}
      {...rest}
    />
  );
}

/* ---------- Radio group ---------- */

export interface RadioOption<T extends string = string> {
  value: T;
  label: string;
  /** A line of explanation under the label. */
  hint?: string;
  /** Card: an icon in a tile before the label. */
  icon?: IconName;
  /** Card: a short fact after the label, such as a Tag ("Branch previews"). Read as part of its description. */
  meta?: ReactNode;
  /** It can't be chosen; a sentence says why, under its hint (a card) or as its tooltip. */
  disabled?: boolean | string;
}

export interface RadioGroupProps<T extends string = string> {
  options: readonly RadioOption<T>[];
  /** The chosen option, or null for none yet. Pass this to control it from outside. */
  value?: T | null;
  /** The option chosen at first when the group manages itself: the first by default, or null for none. */
  defaultValue?: T | null;
  onValueChange?: (value: T) => void;
  /** The group's name for screen readers. */
  label: string;
  /** "list": rows with a radio mark. "card": cards side by side, each with an icon, a fact and a check. */
  variant?: "list" | "card";
  className?: string;
}

/**
 * Pick exactly one, where each choice needs a sentence of explanation. Behaviour checked against Base UI
 * (@base-ui/react) 1.9.0's RadioGroup: the arrow keys move and choose, wrapping and passing over options that can't
 * be chosen; Space chooses; Enter doesn't. Home and End (which Base UI leaves out) go to the first and last.
 */
export function RadioGroup<T extends string = string>({
  options,
  value,
  defaultValue,
  onValueChange,
  label,
  variant = "list",
  className,
}: RadioGroupProps<T>) {
  const [current, setCurrent] = useControllable<T | null>(
    value,
    defaultValue === undefined ? (options[0]?.value ?? null) : defaultValue,
    onValueChange as ((v: T | null) => void) | undefined,
  );
  const root = useRef<HTMLDivElement>(null);
  const uid = useId();
  const card = variant === "card";
  const usable = options.filter((o) => !o.disabled);
  // One Tab stop: the chosen option, or the first that can be chosen.
  const tabStop = usable.some((o) => o.value === current) ? current : usable[0]?.value;
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, value: T) => {
    // A radio is chosen with Space or an arrow key, never Enter, which is left to the form (as Base UI and native
    // radios do). Shortcuts with ⌘, ⌃ or ⌥ pass through.
    if (e.key === "Enter") return e.preventDefault();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const next = rovingIndex(
      e.key,
      usable.findIndex((o) => o.value === value),
      usable.length,
    );
    const option = next === null ? undefined : usable[next];
    if (!option) return;
    e.preventDefault();
    setCurrent(option.value);
    root.current?.querySelectorAll<HTMLElement>('[role="radio"]')[options.indexOf(option)]?.focus();
  };
  return (
    <div
      ref={root}
      role="radiogroup"
      aria-label={label}
      className={cx("w-radios", card && "card", className)}
    >
      {options.map((o) => {
        const on = o.value === current;
        const why = typeof o.disabled === "string" ? o.disabled : undefined;
        const ids = `${uid}-${o.value}`;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-disabled={o.disabled ? true : undefined}
            aria-label={card ? o.label : undefined}
            aria-describedby={card ? `${ids}-meta ${ids}-hint` : undefined}
            title={!card ? why : undefined}
            tabIndex={o.value === tabStop ? 0 : -1}
            className={cx("w-radio", card && "card", on && "on", o.disabled && "off")}
            onClick={() => !o.disabled && setCurrent(o.value)}
            // An option that can't be chosen doesn't take focus from a click either.
            onMouseDown={(e) => o.disabled && e.preventDefault()}
            onKeyDown={(e) => onKeyDown(e, o.value)}
          >
            {card ? (
              <>
                <span className="hd">
                  {o.icon && (
                    <span className="ic">
                      <Icon name={o.icon} />
                    </span>
                  )}
                  <b>{o.label}</b>
                  <span id={`${ids}-meta`}>{o.meta}</span>
                  <span className="chk">{on && <Icon name="check" size={14} />}</span>
                </span>
                <span id={`${ids}-hint`} className="tx-col">
                  {o.hint && <span>{o.hint}</span>}
                  {why && (
                    <span className="why">
                      <Icon name="triangle-alert" size={12} />
                      {why}
                    </span>
                  )}
                </span>
              </>
            ) : (
              <>
                <span className="mark" aria-hidden="true" />
                <span className="tx-col">
                  <b>{o.label}</b>
                  {o.hint && <small>{o.hint}</small>}
                </span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Suggestions ---------- */

export interface SuggestionListProps {
  /** The list's id: the field's aria-controls. Each suggestion's id is `${id}-${index}`. */
  id: string;
  /** Its name for screen readers: "Variables", "Font families". */
  label: string;
  /** Suggestion rows, optionally in `<div role="group">` groups. */
  children?: ReactNode;
  /**
   * Said in place of the suggestions when there are none: "No fonts match". The list is then a polite status that
   * reads it out, not a listbox.
   */
  empty?: ReactNode;
  /** On the raised surface, floating under its field (Combobox, mentions); otherwise it sits in place. */
  floating?: boolean;
  /**
   * With `floating`: the field it hangs from. The list is then drawn above the page, like a menu, so no panel or
   * scrolling box clips it, and it stays attached to the field while anything scrolls. It is as wide as the field
   * or its longest suggestion, whichever is wider. Without an anchor, the caller places it.
   */
  anchor?: RefObject<HTMLElement | null>;
  className?: string;
  ref?: Ref<HTMLDivElement>;
}

/** The widest an anchored list grows to fit its suggestions on one line. */
const LIST_MAX = 480;

/**
 * Suggestions under a field that keeps focus: the field takes the arrow keys and Enter (pointing aria-activedescendant
 * at `suggestionId(id, index)`), and a click picks without taking focus from it.
 */
export function SuggestionList({
  id,
  label,
  children,
  empty,
  floating = false,
  anchor,
  className,
  ref,
}: SuggestionListProps) {
  const none = empty !== undefined && Children.toArray(children).length === 0;
  const roles = none
    ? ({ role: "status", "aria-live": "polite", "aria-atomic": true } as const)
    : ({ role: "listbox" } as const);
  const body = none ? <div className="empty">{empty}</div> : children;
  if (floating && anchor)
    return (
      <AnchoredList id={id} label={label} anchor={anchor} roles={roles} className={className} ref={ref}>
        {body}
      </AnchoredList>
    );
  return (
    <div
      ref={ref}
      id={id}
      {...roles}
      aria-label={label}
      className={cx("w-suggest", floating && "w-menu", className)}
    >
      {body}
    </div>
  );
}

/** A floating SuggestionList drawn at the end of <body>, under (or, with no room, above) its field. */
function AnchoredList({
  id,
  label,
  anchor,
  roles,
  className,
  ref,
  children,
}: Omit<SuggestionListProps, "floating" | "empty"> & {
  anchor: RefObject<HTMLElement | null>;
  roles: { role: "status" | "listbox" };
}) {
  const own = useRef<HTMLDivElement | null>(null);
  const below = useRef<boolean | null>(null);
  // It floats over the page, so whatever must step aside for floating layers (a native preview) does.
  useLayer();
  useLayoutEffect(() => {
    const place = () => {
      const a = anchor.current;
      const l = own.current;
      if (!a || !l) return;
      l.style.width = "max-content";
      const width = Math.min(Math.max(a.offsetWidth, l.offsetWidth), LIST_MAX, innerWidth - 16);
      l.style.width = `${width}px`;
      const spot = placeUnder(
        a.getBoundingClientRect(),
        { width, height: l.offsetHeight },
        "start",
        undefined,
        below.current ?? undefined,
      );
      below.current ??= spot.below;
      l.style.left = `${spot.left}px`;
      l.style.top = `${spot.top}px`;
    };
    place();
    addEventListener("scroll", place, { capture: true, passive: true });
    addEventListener("resize", place);
    return () => {
      removeEventListener("scroll", place, { capture: true });
      removeEventListener("resize", place);
    };
  });
  return createPortal(
    <div
      ref={(el) => {
        own.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      id={id}
      {...roles}
      aria-label={label}
      className={cx("w w-pop w-suggest w-menu", className)}
    >
      {children}
    </div>,
    document.body,
  );
}

/** The id of a suggestion in a SuggestionList, for the field's aria-activedescendant. */
export const suggestionId = (listId: string, index: number) => `${listId}-${index}`;

export interface SuggestionProps {
  /** The SuggestionList's id. */
  listId: string;
  /** Its place in the list, counting across groups. */
  index: number;
  /** Highlighted by the arrow keys or the pointer: Enter picks it. */
  active?: boolean;
  /** The current value, drawn in the primary text colour. When given, it is what aria-selected says; otherwise
   * aria-selected follows `active`. */
  selected?: boolean;
  /** Picks it. */
  onPick: () => void;
  /** The pointer moved over it. */
  onHover?: () => void;
  /** The row's content: an icon or swatch, a `.tx` label, a quiet `.k` note. */
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/** One suggestion in a SuggestionList. */
export function Suggestion({
  listId,
  index,
  active = false,
  selected,
  onPick,
  onHover,
  children,
  className,
  style,
}: SuggestionProps) {
  return (
    // The field keeps focus; suggestions are chosen with the arrow keys and Enter there.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events
    <div
      id={suggestionId(listId, index)}
      role="option"
      tabIndex={-1}
      aria-selected={selected ?? active}
      className={cx("w-mi", selected && "on", active && "is-hover", className)}
      style={style}
      // Keep focus in the field, so the click lands before the list closes.
      onPointerDown={(e) => e.preventDefault()}
      onPointerMove={onHover}
      onClick={onPick}
    >
      {children}
    </div>
  );
}

/* ---------- Combobox ---------- */

export interface ComboboxProps {
  /** The suggestions. */
  options: readonly string[];
  /** The text in the field. Pass this to control it from outside. */
  value?: string;
  defaultValue?: string;
  /** Called on every change: typing, picking a suggestion, or clearing it with Escape. */
  onValueChange?: (value: string) => void;
  /** Its name for screen readers. */
  label: string;
  placeholder?: string;
  icon?: IconName;
  /** "sm" for a field in an inspector row. */
  size?: "md" | "sm";
  /** Said under the field when nothing matches what was typed: "No fonts match". Without it the list just closes. */
  empty?: string;
  className?: string;
}

/**
 * A field that suggests as you type. You can pick a suggestion or keep what you typed. Behaviour checked against
 * Base UI (@base-ui/react) 1.9.0's Combobox with no selection: nothing is highlighted until an arrow key moves into
 * the list, so Enter keeps what you typed.
 */
export function Combobox({
  options,
  value,
  defaultValue = "",
  onValueChange,
  label,
  placeholder,
  icon,
  size = "md",
  empty,
  className,
}: ComboboxProps) {
  const [text, setText] = useControllable(value, defaultValue, onValueChange);
  const [open, setOpen] = useState(false);
  // The highlighted suggestion, or null for none: focus is in the field, and Enter keeps the text.
  const [active, setActive] = useState<number | null>(null);
  const listId = useId();
  const q = text.trim().toLowerCase();
  const matches = options.filter((o) => o.toLowerCase().includes(q));
  // An exact match is already in the field: it isn't suggested again.
  const shown = matches.filter((o) => o.toLowerCase() !== q);
  const showing = open && shown.length > 0;
  // The empty state shows only for text that matches nothing at all.
  const none = open && empty !== undefined && q !== "" && matches.length === 0;
  const at = active === null || active >= shown.length ? null : active;
  const current = at === null ? undefined : shown[at];

  const pick = (option: string) => {
    setText(option);
    setOpen(false);
    setActive(null);
  };
  /** Moves the highlight one step, passing through "none" (the field) between the last and the first. */
  const step = (down: boolean) => {
    const n = shown.length;
    if (at === null) return setActive(down ? 0 : n - 1);
    const next = at + (down ? 1 : -1);
    setActive(next < 0 || next >= n ? null : next);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const input = e.currentTarget;
    if (e.key === "Home" || e.key === "End") {
      // The caret's keys: they move it to the start or end of the text and never into the list.
      e.preventDefault();
      const to = e.key === "Home" ? 0 : input.value.length;
      input.setSelectionRange(to, to);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (e.shiftKey) return;
      e.preventDefault();
      if (!showing) {
        setOpen(true);
        setActive(null);
      } else step(e.key === "ArrowDown");
    } else if (e.key === "Enter" && showing) {
      // With nothing highlighted, Enter closes the list and goes on to the form.
      if (current === undefined) return setOpen(false);
      e.preventDefault();
      pick(current);
    } else if (e.key === "Escape") {
      // The first Escape closes the list, a second clears the text; only an empty, closed field lets it go on.
      if (showing || none) {
        e.stopPropagation();
        setOpen(false);
        setActive(null);
      } else if (text !== "") {
        e.stopPropagation();
        setText("");
      }
    }
  };

  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box} className={cx("w-combo", className)}>
      <Field
        icon={icon}
        size={size}
        role="combobox"
        aria-label={label}
        aria-expanded={showing}
        aria-controls={showing ? listId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={showing && at !== null ? suggestionId(listId, at) : undefined}
        placeholder={placeholder}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setActive(null);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          setActive(null);
        }}
        onKeyDown={onKeyDown}
      />
      {(showing || none) && (
        <SuggestionList
          id={listId}
          label={label}
          floating
          anchor={box}
          empty={none ? empty : undefined}
          className="w-combo-list"
        >
          {showing &&
            shown.map((o, i) => (
              <Suggestion
                key={o}
                listId={listId}
                index={i}
                active={i === at}
                onPick={() => pick(o)}
                onHover={() => setActive(i)}
              >
                <span className="tx">{o}</span>
              </Suggestion>
            ))}
        </SuggestionList>
      )}
    </div>
  );
}
