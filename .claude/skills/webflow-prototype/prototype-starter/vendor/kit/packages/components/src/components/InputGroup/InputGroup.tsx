import { useId, type ReactNode } from "react";
import { cx } from "../../lib/cx";
import { Field, type FieldProps } from "../Field/Field";

export interface InputGroupProps extends Omit<FieldProps, "leading" | "trailing" | "aria-label" | "prefix"> {
  /** The field's name for screen readers: "Staging address". Addons and buttons aren't part of it. */
  label: string;
  /** Text attached before the value, in the same box: "https://". */
  prefix?: string;
  /** Text attached after the value: ".webflow.io". */
  suffix?: string;
  /** Chips or an icon before the value, after the prefix's place. Use `icon` for a single leading icon. */
  leading?: ReactNode;
  /**
   * Buttons inside the box at its end: IconButton size="xs" (Copy, Show) or a ghost Button size="sm". They sit
   * closer to the edge than text does, with corners that follow the box's.
   */
  actions?: ReactNode;
}

/**
 * A Field with things attached inside its filled box: text addons ("https://", ".webflow.io"), an icon, chips and
 * inline buttons. Pressing an addon puts the caret in the field. The addons are read after the field's name.
 */
export function InputGroup({
  label,
  prefix,
  suffix,
  leading,
  actions,
  className,
  "aria-describedby": describedBy,
  ...rest
}: InputGroupProps) {
  const id = useId();
  const before = prefix ? `${id}-pre` : undefined;
  const after = suffix ? `${id}-suf` : undefined;
  const described = [before, after, describedBy].filter(Boolean).join(" ") || undefined;
  return (
    <Field
      {...rest}
      aria-label={label}
      aria-describedby={described}
      className={cx(
        "w-igroup",
        prefix && "has-pre",
        suffix && "has-suf",
        actions != null && "has-act",
        className,
      )}
      leading={
        (prefix || leading) && (
          <>
            {prefix && (
              <span id={before} className="addon pre">
                {prefix}
              </span>
            )}
            {leading}
          </>
        )
      }
      trailing={
        (suffix || actions != null) && (
          <>
            {suffix && (
              <span id={after} className="addon suf">
                {suffix}
              </span>
            )}
            {actions != null && <span className="acts">{actions}</span>}
          </>
        )
      }
    />
  );
}
