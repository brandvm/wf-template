import type { HTMLAttributes } from "react";
import { cx } from "../../lib/cx";

/** A label trimmed to its cap height, so it sits in the optical centre of the control around it. */
export function Text({ className, ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cx("tx", className)} {...rest} />;
}
