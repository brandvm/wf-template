import type { ReactNode } from "react";
import { cx } from "../../lib/cx";
import { Icon } from "../Icon/Icon";

/**
 * A set of tokens with one primary: the first is solid blue, the rest sit beside it in a soft tint.
 * In a Webflow project these are an element's base class and its combo classes; in an Astro project,
 * a component and its variants, or a list of utility classes.
 */
export function ClassChips({ classes }: { classes: readonly string[] }) {
  return (
    <div className="w-chips">
      {classes.map((c, i) => (
        <ClassChip key={c} combo={i > 0}>
          {c}
        </ClassChip>
      ))}
    </div>
  );
}

/** One class as a chip: solid blue for a base class, the soft tint for a combo class. */
export function ClassChip({ children, combo = false }: { children: string; combo?: boolean }) {
  return (
    <span className={cx("w-cls", combo && "combo")}>
      <span className="tx">{children}</span>
    </span>
  );
}

export interface ChipProps {
  children: string;
  /** "removable" (the default): a token you can take out again. "offer": something you could add, as a quiet
   * button with a plus; pressing it calls `onClick`. */
  variant?: "removable" | "offer";
  /** Its fill: "accent" (the default) for a filter or context you added, "neutral" for an attached file, "warn"
   * for one that may hold secrets. */
  tone?: "accent" | "neutral" | "warn";
  /** Before the name: a file's icon. An offer shows a plus without it. */
  leading?: ReactNode;
  /** Quiet facts after the name: a size, an icon that says how it is sent. */
  meta?: ReactNode;
  /** The full text, for a tooltip, when the name is shortened. */
  title?: string;
  /** Marked for removal: the state after the first Backspace in a chip search. */
  armed?: boolean;
  /** Called when its × is pressed. Without it there is no ×. */
  onRemove?: () => void;
  /** An offer's press. */
  onClick?: () => void;
  /** An offer's name for screen readers: "Add hero.css as context". */
  label?: string;
}

const TONE = { accent: "", neutral: "neutral", warn: "warn" } as const;

/**
 * A small token: a filter added to a search, a file attached to a message (removable), or one the assistant
 * offers to add (offer). Chip is the base for every chip; ClassChips stays separate as the class list.
 */
export function Chip({
  children,
  variant = "removable",
  tone = "accent",
  leading,
  meta,
  title,
  armed = false,
  onRemove,
  onClick,
  label,
}: ChipProps) {
  if (variant === "offer")
    return (
      <button type="button" className="w-chip offer" aria-label={label} title={title} onClick={onClick}>
        {leading ?? <Icon name="plus" size={12} />}
        <span className="tx">{children}</span>
      </button>
    );
  return (
    <span className={cx("w-chip", TONE[tone], leading != null && "lead", armed && "armed")} title={title}>
      {leading}
      <span className="tx">{children}</span>
      {meta}
      {onRemove && (
        <button type="button" aria-label={`Remove ${children}`} onClick={onRemove}>
          <Icon name="close" size={12} />
        </button>
      )}
    </span>
  );
}
