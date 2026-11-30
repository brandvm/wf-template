import type { ButtonHTMLAttributes, MouseEvent, Ref } from "react";
import { cx } from "../../lib/cx";
import type { IconName } from "../../icons";
import { Icon } from "../Icon/Icon";

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** The label. Use a verb: Share, Copy, Clean up. */
  children: string;
  /** Secondary by default. Use one primary per screen; danger only to remove something. */
  variant?: "secondary" | "primary" | "ghost" | "danger";
  /** 24, 28 or 32 px tall. */
  size?: "sm" | "md" | "lg";
  /** An icon before the label. */
  icon?: IconName;
  /** An icon after the label, usually a chevron for a menu. */
  iconRight?: IconName;
  /** A shine sweeps the label, the width holds, and clicks are ignored. */
  loading?: boolean;
  /** The icon alone, for a narrow window; the label stays for screen readers and the tooltip. Needs an icon. */
  iconOnly?: boolean;
  /** Where the icon and label sit: centred, or at the start (a suggestion, a Back link in a sidebar). */
  align?: "center" | "start";
  /** Takes its container's full width. */
  block?: boolean;
  /**
   * The other labels this button takes turns showing ("Share", "Push 3", "Pushing…"): it keeps the widest one's
   * width, so changing label never moves what is beside it.
   */
  sizes?: readonly string[];
  ref?: Ref<HTMLButtonElement>;
}

const VARIANT = { secondary: "", primary: "primary", ghost: "ghost", danger: "danger" } as const;
const SIZE = { sm: "sm", md: "", lg: "lg" } as const;

/** The thing you press to make something happen. */
export function Button({
  children,
  variant = "secondary",
  size = "md",
  icon,
  iconRight,
  loading = false,
  iconOnly = false,
  align = "center",
  block = false,
  sizes,
  className,
  onClick,
  type = "button",
  ...rest
}: ButtonProps) {
  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (loading) return e.preventDefault();
    onClick?.(e);
  };
  return (
    <button
      type={type}
      className={cx(
        "w-btn",
        VARIANT[variant],
        SIZE[size],
        loading && "loading",
        iconOnly && icon && "icon",
        align === "start" && "start",
        block && "block",
        className,
      )}
      aria-busy={loading || undefined}
      title={iconOnly && icon ? children : undefined}
      onClick={handleClick}
      {...rest}
    >
      {/* With `sizes`, the icon and label sit together, centred, in a box as wide as the widest label: the spacing
          stays even on both sides whichever label shows. data-text lets the loading shine be painted on the letters. */}
      {sizes?.length && !(iconOnly && icon) ? (
        <span className="w-btn-size">
          <span className="cur">
            {icon && <Icon name={icon} size={14} />}
            <span className="tx" data-text={children}>
              {children}
            </span>
          </span>
          {[...new Set(sizes)].map((s) => (
            <span key={s} className="ghost" aria-hidden="true">
              {icon && <span className="ic" />}
              <span data-l={s} />
            </span>
          ))}
        </span>
      ) : (
        <>
          {icon && <Icon name={icon} size={14} />}
          <span className={iconOnly && icon ? "sr" : "tx"} data-text={children}>
            {children}
          </span>
        </>
      )}
      {iconRight && <Icon name={iconRight} size={12} />}
    </button>
  );
}
