import {
  Children,
  cloneElement,
  isValidElement,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from "react";
import { cx } from "../../lib/cx";
import { Button, type ButtonProps } from "../Button/Button";
import { IconButton, type IconButtonProps } from "../IconButton/IconButton";

export interface ButtonGroupProps {
  /** Buttons, IconButtons or a Select, joined into one control. A floating Menu may sit beside them. */
  children: ReactNode;
  /** The group's name for screen readers: "Push", "History". */
  label: string;
  /** Side by side (the default), or stacked, each as wide as the widest. */
  orientation?: "horizontal" | "vertical";
  /** 24, 28 or 32 px tall, as Button's sizes. A member that sets its own size keeps it, so leave it out. */
  size?: "sm" | "md" | "lg";
  className?: string;
  style?: CSSProperties;
}

const SIZE = { sm: "sm", md: "", lg: "lg" } as const;

/**
 * Buttons joined into one control: shared edges, the inner corners squared and a hairline between. A split button
 * is a Button and a Button with `iconOnly` that opens a Menu; it adds only the grouping, never its own buttons.
 */
export function ButtonGroup({
  children,
  label,
  orientation = "horizontal",
  size = "md",
  className,
  style,
}: ButtonGroupProps) {
  // Members take the group's size unless they set their own: Button and IconButton through their size prop (an
  // IconButton has no 32 px size, so the stylesheet sizes it then), anything else (a Select) through the stylesheet.
  const members = Children.map(children, (child) => {
    if (!isValidElement(child)) return child;
    if (child.type === Button) {
      const props = child.props as ButtonProps;
      return props.size ? child : cloneElement(child as ReactElement<ButtonProps>, { size });
    }
    if (child.type === IconButton) {
      const props = child.props as IconButtonProps;
      return props.size || size === "lg"
        ? child
        : cloneElement(child as ReactElement<IconButtonProps>, { size: size === "sm" ? "sm" : "md" });
    }
    return child;
  });
  return (
    <div
      role="group"
      aria-label={label}
      className={cx("w-bgroup", orientation === "vertical" && "v", SIZE[size], className)}
      style={style}
    >
      {members}
    </div>
  );
}
