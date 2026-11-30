// Wiring checked against Base UI's Field (@base-ui/react 1.9.0): the error and the description describe the input
// (aria-describedby), an error marks it invalid (aria-invalid), and required stays the input's own attribute.
import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { cx } from "../../lib/cx";
import type { IconName } from "../../icons";
import { Icon } from "../Icon/Icon";

export interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  /** A leading icon, usually search. */
  icon?: IconName;
  /** Chips shown before the text (see Chip). */
  leading?: ReactNode;
  /** Something at the end: a key hint or an icon. */
  trailing?: ReactNode;
  /** Tints the field and shows this underneath. */
  error?: string;
  /** A quiet hint underneath that says what goes in: "Starts with figd_". Read with the field. */
  description?: string;
  /** For code-like values: tokens, commit IDs. */
  mono?: boolean;
  /** 28 px (32 Relaxed), or "sm": 26 px (30), for fields in an inspector row or a list. */
  size?: "md" | "sm";
  /** Classes for the outer box, which holds the field and its error: for placing it in a row or a grid. */
  wrapClassName?: string;
  /**
   * The field alone, without the outer box: for a cell in a grid or a flex row that places the field itself (a
   * number in an inspector row, a colour's channels). It can't show an error or a description under it.
   */
  bare?: boolean;
  ref?: Ref<HTMLInputElement>;
}

/** Text input and search. Filled, never outlined; errors tint the field and say why underneath. */
export function Field({
  icon,
  leading,
  trailing,
  error,
  description,
  mono = false,
  size = "md",
  wrapClassName,
  bare = false,
  className,
  ...rest
}: FieldProps) {
  const errorId = useId();
  const descriptionId = useId();
  const field = (
    <label className={cx("w-field", error && "error", mono && "mono", size === "sm" && "sm", className)}>
      {icon && <Icon name={icon} size={14} />}
      {leading}
      <input
        aria-invalid={error ? true : undefined}
        {...rest}
        // The error, the description, then anything the caller adds (an InputGroup's addons).
        aria-describedby={
          [
            error && !bare ? errorId : undefined,
            description && !bare ? descriptionId : undefined,
            rest["aria-describedby"],
          ]
            .filter(Boolean)
            .join(" ") || undefined
        }
      />
      {trailing}
    </label>
  );
  if (bare) return field;
  return (
    <div className={cx("w-field-wrap", wrapClassName)}>
      {field}
      {description && (
        <div id={descriptionId} className="w-field-msg">
          {description}
        </div>
      )}
      {error && (
        <div id={errorId} className="w-field-msg error">
          {error}
        </div>
      )}
    </div>
  );
}
