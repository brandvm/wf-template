import type { CSSProperties, ReactNode } from "react";
import { cx } from "../../lib/cx";

/** Up to two initials: "Site A" gives "SA", "Northwind" gives "N". */
export function initials(name: string): string {
  const words = name
    .trim()
    .split(/[\s_-]+/)
    .filter((w) => /\p{L}|\p{N}/u.test(w));
  const letters = words.slice(0, 2).map((w) => [...w.replace(/^[^\p{L}\p{N}]+/u, "")][0] ?? "");
  return letters.join("").toUpperCase() || "?";
}

/** Settings as grouped rows on one surface. Keep a group to about five rows. */
export function SettingsGroup({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  /** For sizing it in place: a width. */
  style?: CSSProperties;
}) {
  return (
    <div className={cx("w-group", className)} style={style}>
      {children}
    </div>
  );
}

export interface SettingItemProps {
  /** What the setting is. */
  title: string;
  /** One or two plain sentences: what it does, in the user's words. */
  text?: ReactNode;
  /** A status dot before the title. */
  lead?: ReactNode;
  /** The control on the right: a Switch, Button or Select. */
  children?: ReactNode;
}

/** One setting: a title, a line of explanation and a control. */
export function SettingItem({ title, text, lead, children }: SettingItemProps) {
  return (
    <div className="w-item">
      <span className="tx">
        {/* The status dot sits on the title's line, not between the title and its explanation. */}
        <span className="t">
          {lead}
          <b>{title}</b>
        </span>
        {text && <small>{text}</small>}
      </span>
      {children}
    </div>
  );
}
