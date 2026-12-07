// Behaviour checked against Base UI's Tabs (@base-ui/react 1.9.0): roving focus that wraps, Home and End, disabled
// tabs skipped, automatic or manual activation.
import { useRef, type KeyboardEvent } from "react";
import { cx } from "../../lib/cx";
import { rovingIndex } from "../../lib/roving";
import { useControllable } from "../../lib/useControllable";

export interface TabsProps<T extends string = string> {
  /** The tab names, in order. Each is both the label and the value. */
  tabs: readonly T[];
  /** The selected tab. Pass this to control it from outside. */
  value?: T;
  /** The tab selected at first when the control manages itself. Defaults to the first. */
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  /** The group's name for screen readers. */
  label: string;
  /** Tabs that can't be chosen now. The arrow keys skip them. */
  disabled?: readonly T[];
  /**
   * "auto" (the default): the arrow keys select as they move. "manual": they only move focus, and Space or Enter
   * selects, for tabs whose panel is slow to show.
   */
  activation?: "auto" | "manual";
  className?: string;
}

/** The sections of a side panel. Quieter than a segmented control, because they sit above content all day. */
export function Tabs<T extends string = string>({
  tabs,
  value,
  defaultValue,
  onValueChange,
  label,
  disabled,
  activation = "auto",
  className,
}: TabsProps<T>) {
  const [selected, setSelected] = useControllable(value, defaultValue ?? (tabs[0] as T), onValueChange);
  const root = useRef<HTMLDivElement>(null);
  const enabled = disabled?.length ? tabs.filter((t) => !disabled.includes(t)) : tabs;
  // One Tab stop: the selected tab, or the first that can be chosen when the selected one can't.
  const stop = enabled.includes(selected) ? selected : enabled[0];

  // Arrow keys move among the tabs that can be chosen, so the whole control is one Tab stop.
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, from: T) => {
    const next = rovingIndex(e.key, enabled.indexOf(from), enabled.length);
    const tab = next === null ? undefined : enabled[next];
    if (tab === undefined) return;
    e.preventDefault();
    if (activation === "auto") setSelected(tab);
    root.current?.querySelectorAll<HTMLElement>(":scope > button")[tabs.indexOf(tab)]?.focus();
  };

  return (
    <div ref={root} role="tablist" aria-label={label} className={cx("w-tabs", className)}>
      {tabs.map((t) => {
        const on = t === selected;
        return (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={on}
            disabled={disabled?.includes(t)}
            tabIndex={t === stop ? 0 : -1}
            className={cx(on && "on")}
            onKeyDown={(e) => onKeyDown(e, t)}
            onClick={() => setSelected(t)}
          >
            <span className="tx">{t}</span>
          </button>
        );
      })}
    </div>
  );
}
