import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { cx } from "../../lib/cx";
import type { IconName } from "../../icons";
import { Icon } from "../Icon/Icon";

export interface IconButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children" | "aria-label"
> {
  /** Which icon to show. */
  icon: IconName;
  /** Required. Shown as the tooltip and read by screen readers. */
  label: string;
  /** For a toggle: whether it is on. Omit for a plain action. */
  pressed?: boolean;
  /** 28, 24 or 20 px. "xs" is for actions inside a row: a tab's close, a row's more. */
  size?: "md" | "sm" | "xs";
  /**
   * "hover": a row action, hidden until its row (the button's parent) is hovered or has keyboard focus, or the
   * button itself has focus. It keeps its place while hidden, so nothing moves when it shows.
   */
  reveal?: "hover";
  /** With reveal: shown anyway, as on the selected row. */
  shown?: boolean;
  /**
   * With reveal: what sits in the button's place while it is hidden, such as an unsaved dot. It gives way to the
   * icon when the row is hovered or focused.
   */
  idle?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

/** A square button with one icon, for toolbars and row actions. */
export function IconButton({
  icon,
  label,
  pressed,
  size = "md",
  reveal,
  shown = false,
  idle,
  className,
  type = "button",
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        "w-ib",
        pressed && "on",
        size !== "md" && size,
        reveal && "reveal",
        reveal && shown && "shown",
        reveal && idle != null && "has-idle",
        className,
      )}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      {...rest}
    >
      <Icon name={icon} size={14} />
      {reveal && idle != null && (
        <span className="idle" aria-hidden="true">
          {idle}
        </span>
      )}
    </button>
  );
}
