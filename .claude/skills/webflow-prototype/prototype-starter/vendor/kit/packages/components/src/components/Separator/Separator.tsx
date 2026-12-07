// Ported from Base UI's Separator (@base-ui/react 1.9.0): role="separator" with aria-orientation; a decorative one
// is hidden from screen readers (role="none"), as shadcn's decorative separator.
import type { CSSProperties } from "react";
import { cx } from "../../lib/cx";

export interface SeparatorProps {
  /** A line across (between rows) or up and down (between controls in a row). */
  orientation?: "horizontal" | "vertical";
  /** Only for looks: screen readers skip it. Use when the groups on either side are already named. */
  decorative?: boolean;
  /** Placement, such as its margin. */
  className?: string;
  style?: CSSProperties;
}

/** A hairline between groups inside one surface, across or up and down. The same line as a Menu's. */
export function Separator({
  orientation = "horizontal",
  decorative = false,
  className,
  style,
}: SeparatorProps) {
  return (
    <div
      role={decorative ? "none" : "separator"}
      aria-orientation={decorative ? undefined : orientation}
      className={cx("w-separator", orientation === "vertical" && "v", className)}
      style={style}
    />
  );
}
