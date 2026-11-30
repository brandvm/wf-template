import type { ButtonHTMLAttributes, Ref } from "react";
import { cx } from "../../lib/cx";
import { useControllable } from "../../lib/useControllable";

export interface SwitchProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children" | "onChange" | "role"
> {
  /** Whether it is on. Pass this to control it from outside. */
  checked?: boolean;
  /** Its starting state when you let the switch manage itself. */
  defaultChecked?: boolean;
  /** Called with the new state when it is flipped. */
  onCheckedChange?: (checked: boolean) => void;
  /** Its name for screen readers. The visible label sits beside it. */
  label: string;
  ref?: Ref<HTMLButtonElement>;
}

/** On or off, for settings that apply the moment you flip them. */
export function Switch({
  checked,
  defaultChecked = false,
  onCheckedChange,
  label,
  className,
  onClick,
  ...rest
}: SwitchProps) {
  const [on, setOn] = useControllable(checked, defaultChecked, onCheckedChange);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={cx("w-switch", on && "on", className)}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) setOn(!on);
      }}
      {...rest}
    />
  );
}
