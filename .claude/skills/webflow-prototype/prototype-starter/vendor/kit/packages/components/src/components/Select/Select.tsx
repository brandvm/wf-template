// Behaviour checked against Base UI (@base-ui/react) 1.9.0: Select's root, trigger and useTypeahead.
import { useCallback, useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { cx } from "../../lib/cx";
import { useControllable } from "../../lib/useControllable";
import type { IconName } from "../../icons";
import { Icon } from "../Icon/Icon";
import { Menu, MenuItem, MenuLabel } from "../Overlays/Overlays";
import { Dot, type Tone } from "../Status/Status";

/** An option with more than its value: a label, a quiet note, a status dot or an icon. */
export interface SelectOption<T extends string = string> {
  value: T;
  /** What it's called; the value by default. */
  label?: string;
  /** Said quietly after it in the menu: "acme.webflow.io", "Not running". */
  note?: string;
  /** A status dot before it, in the menu and (chip) on the trigger. */
  tone?: Tone;
  /** An icon before it, in the menu and on the trigger. */
  icon?: IconName;
  /** The trigger's text while it is chosen, when that says more than its label: "Staging · 3 behind". */
  trigger?: string;
  /** Shown but can't be chosen: the arrow keys and typing pass over it. */
  disabled?: boolean;
}

/** A labelled group of more options under the first ones, after a separator: Live's releases. */
export interface SelectSection<T extends string = string> {
  /** Its quiet heading: "Live · example.com". */
  label: string;
  options: readonly (T | SelectOption<T>)[];
}

export interface SelectProps<T extends string = string> {
  /** Everything you can pick: plain values, or options with a label, note, dot or icon. */
  options: readonly (T | SelectOption<T>)[];
  /** The current choice. Pass this to control it from outside. */
  value?: T;
  /** The choice at first when the select manages itself. Defaults to the first option. */
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  /** Its name for screen readers, and the menu's. */
  label: string;
  /**
   * "default": a filled field. "chip": a small raised chip, as at the start of the bar's address (the environment,
   * the account). "inline": quiet text with a chevron, inside another control (a field's unit, the prompt's mode).
   */
  variant?: "default" | "chip" | "inline";
  /** The trigger's text when nothing is chosen: "Choose an account". */
  placeholder?: string;
  /** An icon on the trigger in place of the chosen option's own icon or dot. */
  icon?: IconName;
  /** The trigger's text colour, for a choice that is a status (the mode Auto in amber). Inline only. */
  tone?: Tone;
  /** More options in labelled groups under the first ones, chosen like them. */
  sections?: readonly SelectSection<T>[];
  /**
   * More texts a chip or inline trigger keeps room for, besides its options': the widest state it can be in
   * ("Staging · 99+ behind"), so it never changes width.
   */
  sizes?: readonly string[];
  /** More actions under the options, after a separator: "Manage accounts". */
  actions?: readonly { label: string; icon?: IconName; onSelect: () => void }[];
  /** The menu's least width, in px. */
  menuWidth?: number;
  /** A class for the menu, when its items need a different look (units in capitals). */
  menuClassName?: string;
  disabled?: boolean;
  /** The trigger's id, for a visible Label's htmlFor. */
  id?: string;
  className?: string;
  ref?: Ref<HTMLButtonElement>;
}

const option = <T extends string>(o: T | SelectOption<T>): SelectOption<T> =>
  typeof o === "string" ? { value: o } : o;

/** How long a pause ends a type-ahead search, as in Base UI. */
const TYPEAHEAD_MS = 750;

/**
 * Type-ahead, as Base UI's useTypeahead: letters typed in quick succession make one search for the next label that
 * starts with them, after `from`; typing the same letter again steps on to the next label starting with it. Returns
 * the index found, -1 for no match, or null when the key isn't one that types.
 */
function useTypeahead() {
  const state = useRef({
    text: "",
    prev: -1,
    match: -1,
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
  });
  const reset = useCallback(() => {
    const s = state.current;
    clearTimeout(s.timer);
    s.text = "";
    s.match = -1;
  }, []);
  const find = useCallback(
    (
      e: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean },
      labels: readonly string[],
      from: number,
      usable: (i: number) => boolean,
    ): number | null => {
      const s = state.current;
      if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return null;
      // A space only types inside a search ("Home — 1440"); on its own it presses the control.
      if (e.key === " " && s.text === "") return null;
      if (s.text === "") s.prev = from;
      const lower = labels.map((l) => l.toLowerCase());
      // The same letter again steps to the next match, unless some label starts with a doubled letter ("Aaron").
      const steps = lower.every((l, i) => !usable(i) || l[0] !== l[1]);
      if (steps && s.text === e.key.toLowerCase()) {
        s.text = "";
        s.prev = s.match;
      }
      s.text += e.key.toLowerCase();
      clearTimeout(s.timer);
      s.timer = setTimeout(() => {
        s.text = "";
        s.prev = s.match;
      }, TYPEAHEAD_MS);
      const n = lower.length;
      for (let k = 0; k < n; k++) {
        const i = (((s.prev + 1 + k) % n) + n) % n;
        if (usable(i) && lower[i]?.startsWith(s.text)) {
          s.match = i;
          return i;
        }
      }
      if (e.key !== " ") s.text = "";
      return -1;
    },
    [],
  );
  useEffect(() => () => clearTimeout(state.current.timer), []);
  return { find, reset };
}

const TRIGGER = { default: "w-select", chip: "w-chip-menu", inline: "w-select-inline" } as const;

/** Pick one from a list that is too long for a segmented control. Its menu is a Menu. */
export function Select<T extends string = string>({
  options,
  value,
  defaultValue,
  onValueChange,
  label,
  variant = "default",
  placeholder,
  icon,
  tone,
  sections = [],
  sizes = [],
  actions = [],
  menuWidth,
  menuClassName,
  disabled,
  className,
  id,
  ref,
}: SelectProps<T>) {
  const list = options.map(option);
  const groups = sections.map((s) => ({ label: s.label, options: s.options.map(option) }));
  const every = [...list, ...groups.flatMap((g) => g.options)];
  const [current, setCurrent] = useControllable(value, defaultValue ?? (list[0]?.value as T), onValueChange);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const close = useCallback(() => setOpen(false), []);
  const closedSearch = useTypeahead();
  const spaceTyped = useRef(false);
  const chosen = every.find((o) => o.value === current);
  const text = chosen ? (chosen.trigger ?? chosen.label ?? chosen.value) : (placeholder ?? current);
  // Every text the trigger can show, so a chip or inline select keeps the widest one's width.
  const widths = [
    ...new Set([
      ...every.flatMap((o) => [o.label ?? o.value, ...(o.trigger ? [o.trigger] : [])]),
      ...sizes,
      ...(placeholder ? [placeholder] : []),
    ]),
  ];
  const item = (o: SelectOption<T>) => (
    <MenuItem
      key={o.value}
      id={o.value}
      label={o.label ?? o.value}
      icon={o.icon}
      tone={o.tone}
      note={o.note}
      checked={o.value === current}
      disabled={o.disabled}
      onSelect={() => setCurrent(o.value)}
    />
  );
  const lead = icon ?? chosen?.icon;

  useEffect(() => {
    closedSearch.reset();
    if (!open) return;
    // The menu has focused the chosen option by now (its effect runs first): keep it in sight in a long list. Typing
    // in the open list is the Menu's own type-ahead.
    const focused = document.activeElement;
    if (focused?.closest(".w-select-menu")) focused.scrollIntoView?.({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opening
  }, [open]);

  return (
    <>
      <button
        id={id}
        ref={(el) => {
          trigger.current = el;
          if (typeof ref === "function") ref(el);
          else if (ref) ref.current = el;
        }}
        type="button"
        className={cx(
          TRIGGER[variant],
          variant === "inline" && tone && tone !== "neutral" && tone,
          className,
        )}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${label}: ${text}`}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if (open) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
            return;
          }
          // Typing on the closed field picks the next option starting with those letters, as a native select does.
          const at = closedSearch.find(
            e,
            every.map((o) => o.label ?? o.value),
            every.findIndex((o) => o.value === current),
            (i) => !every[i]?.disabled,
          );
          if (at === null) return;
          e.preventDefault();
          spaceTyped.current = e.key === " ";
          const next = every[at];
          if (next && next.value !== current) setCurrent(next.value);
        }}
        onKeyUp={(e) => {
          // A space inside a type-ahead search ("Home — 1440") types; it doesn't press the field open.
          if (e.key === " " && spaceTyped.current) e.preventDefault();
          spaceTyped.current = false;
        }}
      >
        {lead ? (
          <Icon name={lead} size={12} />
        ) : (
          variant === "chip" && chosen?.tone && <Dot tone={chosen.tone} />
        )}
        {variant === "default" ? (
          <span className="tx v">{text}</span>
        ) : (
          // A chip or inline trigger keeps one width whichever option is chosen: every option's label sits in the
          // same grid cell (drawn by CSS from data-l, so it's never read aloud or found as text), the widest sets it.
          <span className="tx v w-select-size">
            <span className="cur">{text}</span>
            {widths.map((w) => (
              <span key={w} className="ghost" data-l={w} aria-hidden="true" />
            ))}
          </span>
        )}
        <Icon name="chevron-down" size={12} />
      </button>
      {open && (
        <Menu
          anchor={trigger}
          onClose={close}
          label={label}
          minWidth={menuWidth}
          className={cx("w-select-menu", menuClassName)}
        >
          {list.map(item)}
          {groups.map((g) => (
            <SelectGroup key={g.label} label={g.label}>
              {g.options.map(item)}
            </SelectGroup>
          ))}
          {actions.length > 0 && <hr />}
          {actions.map((a) => (
            <MenuItem key={a.label} id={a.label} label={a.label} icon={a.icon} onSelect={a.onSelect} />
          ))}
        </Menu>
      )}
    </>
  );
}

/** A section of a Select's menu: a separator, its heading, then its options. */
function SelectGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <hr />
      <MenuLabel>{label}</MenuLabel>
      {children}
    </>
  );
}
