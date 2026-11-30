// Behaviour checked against Base UI's Checkbox (@base-ui/react 1.9.0): the mixed state, aria-checked="mixed".
import type { ButtonHTMLAttributes, Ref } from "react";
import { cx } from "../../lib/cx";
import { useControllable } from "../../lib/useControllable";
import { Icon } from "../Icon/Icon";

export interface CheckboxProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children" | "onChange" | "role" | "defaultChecked"
> {
  /**
   * Whether it is ticked. Pass this to control it from outside. "mixed": some of what it stands for is ticked (an
   * "All" box over a list); a click ticks it.
   */
  checked?: boolean | "mixed";
  /** Its starting state when you let the checkbox manage itself. */
  defaultChecked?: boolean | "mixed";
  /** Called with the new state when it is ticked or unticked. A mixed box always turns ticked. */
  onCheckedChange?: (checked: boolean) => void;
  /** Its name for screen readers. The visible label sits beside it. */
  label: string;
  ref?: Ref<HTMLButtonElement>;
}

/** Pick any number from a list. The tick draws itself; a mixed box shows a dash. */
export function Checkbox({
  checked,
  defaultChecked = false,
  onCheckedChange,
  label,
  className,
  onClick,
  ...rest
}: CheckboxProps) {
  const [state, setState] = useControllable<boolean | "mixed">(
    checked,
    defaultChecked,
    onCheckedChange && ((next) => onCheckedChange(next === true)),
  );
  const mixed = state === "mixed";
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={state}
      aria-label={label}
      className={cx("w-check", state === true && "on", mixed && "mixed", className)}
      onClick={(e) => {
        onClick?.(e);
        // Mixed turns ticked, as Base UI and the platform do.
        if (!e.defaultPrevented) setState(mixed ? true : !state);
      }}
      {...rest}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path className="tick" pathLength={1} d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
      {mixed && <Icon name="minus" size={12} />}
    </button>
  );
}
