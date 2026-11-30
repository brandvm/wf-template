import { useId, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { cx } from "../../lib/cx";
import { rovingIndex } from "../../lib/roving";
import { useControllable } from "../../lib/useControllable";
import type { IconName } from "../../icons";
import { Icon } from "../Icon/Icon";
import { Spinner } from "../Feedback/Feedback";
import type { Tone } from "../Status/Status";

export interface ListItem {
  id: string;
  name: string;
  icon?: IconName;
  /** Something else before the name, when there is no icon: an avatar, a spinner, a status icon. */
  leading?: ReactNode;
  /** A quiet value on the right. It gives way before the name does. */
  hint?: string;
  /** Something after the name and hint: a Tag. */
  trailing?: ReactNode;
  /** The row's tooltip: its full name, or the file behind it. */
  title?: string;
  /** A state class for the row's own look: "undone", "failed". */
  className?: string;
}

/** A labelled group of rows: "Weftly", "Clients". */
export interface ListGroup {
  label: string;
  items: readonly ListItem[];
}

export interface ListProps {
  /** The rows, or give `groups`. */
  items?: readonly ListItem[];
  /** Rows in labelled groups, each under a ListLabel. */
  groups?: readonly ListGroup[];
  /** The selected item's id. Pass this to control it from outside. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (id: string) => void;
  /** Called when a row is clicked or chosen with Enter or Space: open it, jump to it. */
  onActivate?: (id: string) => void;
  /**
   * "listbox" (the default): pick one, and the arrow keys move the selection. "nav": places to go, as buttons;
   * the arrows move focus, Enter, Space or a click goes there, and the place shown is marked current. "list":
   * rows that each do something (no selection); the arrows move focus.
   */
  as?: "listbox" | "nav" | "list";
  /**
   * With "listbox": "focus" (the default) selects as the arrows move; "activate" moves focus only and selects on
   * Enter, Space or a click (the steps of an undo history).
   */
  selectOn?: "focus" | "activate";
  /** 28 px rows, or 30 px for sidebars and settings. */
  size?: "md" | "lg";
  /** A faint hairline between rows, for lists read row by row (This week, results). */
  divided?: boolean;
  /** The list's name for screen readers. */
  label: string;
  className?: string;
  ref?: Ref<HTMLElement>;
}

/**
 * A flat list of rows, optionally in groups: pages, settings sections, routes, history steps, tasks. It is one Tab
 * stop; the arrow keys, Home and End move within it.
 */
export function List({
  items,
  groups,
  value,
  defaultValue,
  onValueChange,
  onActivate,
  as = "listbox",
  selectOn = "focus",
  size = "md",
  divided = false,
  label,
  className,
  ref,
}: ListProps) {
  const sets: readonly { label?: string; items: readonly ListItem[] }[] = groups ?? [{ items: items ?? [] }];
  const all = sets.flatMap((g) => g.items);
  const [current, setCurrent] = useControllable(value, defaultValue ?? "", onValueChange);
  const root = useRef<HTMLElement | null>(null);
  const base = useId();
  // Moving focus without choosing (nav, list, selectOn="activate"): the row the arrows last moved to keeps Tab.
  const [focused, setFocused] = useState<string | null>(null);
  const follows = as === "listbox" && selectOn === "focus";
  const tabStop =
    !follows && focused && all.some((i) => i.id === focused)
      ? focused
      : all.some((i) => i.id === current)
        ? current
        : all[0]?.id;

  const choose = (id: string) => {
    setFocused(id);
    if (as !== "list") setCurrent(id);
    onActivate?.(id);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLElement>, index: number) => {
    const last = all.length - 1;
    if ((e.key === "Enter" || e.key === " ") && (!follows || onActivate)) {
      const item = all[index];
      if (!item) return;
      e.preventDefault();
      return choose(item.id);
    }
    // A nav, like the tabs and segments it sits among, wraps around at its ends; a list stops there.
    const next =
      as === "nav"
        ? rovingIndex(e.key, index, all.length)
        : e.key === "ArrowDown"
          ? Math.min(last, index + 1)
          : e.key === "ArrowUp"
            ? Math.max(0, index - 1)
            : e.key === "Home"
              ? 0
              : e.key === "End"
                ? last
                : null;
    const item = next === null ? undefined : all[next];
    if (!item) return;
    e.preventDefault();
    if (follows) setCurrent(item.id);
    else setFocused(item.id);
    root.current?.querySelectorAll<HTMLElement>("[data-row]")[next as number]?.focus();
  };

  const row = (item: ListItem, index: number) => {
    const on = as !== "list" && item.id === current;
    const content = (
      <>
        {item.icon ? (
          <span className="ic">
            <Icon name={item.icon} size={14} />
          </span>
        ) : (
          item.leading && <span className="ic">{item.leading}</span>
        )}
        <span className="nm">{item.name}</span>
        {item.hint !== undefined && (
          <span className="tg" title={item.hint}>
            {item.hint}
          </span>
        )}
        {item.trailing}
      </>
    );
    const cls = cx("w-row", on && "on", size === "lg" && "lg", item.className);
    const tabIndex = item.id === tabStop ? 0 : -1;
    if (as === "listbox")
      return (
        <div
          key={item.id}
          role="option"
          data-row=""
          tabIndex={tabIndex}
          aria-selected={on}
          title={item.title}
          className={cls}
          onClick={() => (follows ? (setCurrent(item.id), onActivate?.(item.id)) : choose(item.id))}
          onKeyDown={(e) => onKeyDown(e, index)}
        >
          {content}
        </div>
      );
    const button = (
      <button
        key={item.id}
        type="button"
        data-row=""
        tabIndex={tabIndex}
        aria-current={on ? "page" : undefined}
        title={item.title}
        className={cls}
        onClick={() => choose(item.id)}
        onKeyDown={(e) => onKeyDown(e, index)}
      >
        {content}
      </button>
    );
    return as === "list" ? (
      <div key={item.id} role="listitem">
        {button}
      </div>
    ) : (
      button
    );
  };

  let index = 0;
  const body = sets.map((g, gi) => {
    const rows = g.items.map((item) => row(item, index++));
    if (g.label === undefined) return rows;
    const id = `${base}-g${gi}`;
    return (
      <div key={g.label} role="group" aria-labelledby={id} className="w-list-group">
        <div id={id} className="w-group-label">
          {g.label}
        </div>
        {rows}
      </div>
    );
  });

  const setRoot = (el: HTMLElement | null) => {
    root.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) ref.current = el;
  };
  if (as === "nav")
    return (
      <nav ref={setRoot} aria-label={label} className={cx("w-list", divided && "divided", className)}>
        {body}
      </nav>
    );
  return (
    <div
      ref={setRoot}
      role={as === "list" ? "list" : "listbox"}
      aria-label={label}
      className={cx("w-list", divided && "divided", className)}
    >
      {body}
    </div>
  );
}

/** A heading between groups of rows: "CMS · Case studies". */
export function ListLabel({ children }: { children: string }) {
  return <div className="w-group-label">{children}</div>;
}

/** A footer row's hint as a button of its own: the last push, which opens push history. */
export interface FootHint {
  /** What it says: "Pushed just now · Sam Lee". Cut short with an ellipsis when the row is narrow. */
  text: string;
  /** Amber when something waits or needs a look, red when it failed; quiet grey otherwise. */
  tone?: Tone;
  /** A spinner before the text, while something is under way. */
  busy?: boolean;
  /** Makes the hint a button: opens more about it. */
  onClick?: () => void;
  /** Whether what it opens is open. */
  expanded?: boolean;
  /** The button's name for screen readers, when its text alone doesn't say what it opens. */
  label?: string;
  /** The hint's button, for anchoring what it opens. */
  ref?: Ref<HTMLButtonElement>;
}

export interface FootRowProps {
  /** The status's name, after `leading`: "Dev server", "Push on save". */
  children: ReactNode;
  /** The status before the name: a Dot, a Spinner, a Switch or a status icon. It sits on the content edge. */
  leading?: ReactNode;
  /**
   * A quiet value on the right: "localhost:3000", "Sam · 2 min ago". Give a FootHint for a toned value or one that
   * is a button of its own (only on a row without onClick, so buttons never nest).
   */
  hint?: string | FootHint;
  /** Colours a status icon in `leading`: amber for a warning, red for an error. The words keep their colour. */
  tone?: Tone;
  /** Makes the line a button, for opening more about it (a log, a menu). Without it the line is static. */
  onClick?: () => void;
  /** Whether what the button opens is open. Only with onClick. */
  expanded?: boolean;
  /** The button's name for screen readers, when its text alone doesn't say what it opens. */
  label?: string;
  /** The button, for anchoring what it opens. */
  ref?: Ref<HTMLButtonElement>;
  /** A class for finding the row, or placing it. */
  className?: string;
}

const TONE = { neutral: "", ok: "ok", warn: "warn", err: "err", accent: "accent" } as const;

function Hint({ hint }: { hint: string | FootHint }) {
  if (typeof hint === "string") return <small>{hint}</small>;
  const { text, tone = "neutral", busy = false, onClick, expanded, label, ref } = hint;
  const body = (
    <>
      {busy && <Spinner />}
      <span className="t">{text}</span>
    </>
  );
  if (!onClick) return <small className={cx("w-frow-hint", TONE[tone])}>{body}</small>;
  return (
    <button
      ref={ref}
      type="button"
      className={cx("w-frow-hint", TONE[tone])}
      aria-expanded={expanded}
      aria-label={label}
      onClick={onClick}
    >
      {body}
    </button>
  );
}

/**
 * A panel footer line: a status on the left, a quiet value on the right. With onClick the line is a button; or its
 * hint can be a button of its own, beside a control in the line (a Switch).
 */
export function FootRow({
  children,
  leading,
  hint,
  tone,
  onClick,
  expanded,
  label,
  ref,
  className,
}: FootRowProps) {
  const cls = cx("w-frow", tone && TONE[tone], className);
  if (onClick)
    return (
      <button
        ref={ref}
        type="button"
        className={cls}
        aria-expanded={expanded}
        aria-label={label}
        onClick={onClick}
      >
        {leading && <span className="lead">{leading}</span>}
        {children}
        {hint && <Hint hint={typeof hint === "string" ? hint : { ...hint, onClick: undefined }} />}
      </button>
    );
  return (
    <div className={cls}>
      {leading && <span className="lead">{leading}</span>}
      {children}
      {hint && <Hint hint={hint} />}
    </div>
  );
}
