import type { ReactNode } from "react";
import type { IconName } from "../../icons";
import { cx } from "../../lib/cx";
import { List } from "../List/List";

/** One place in the settings sidebar. */
export interface SettingsNavItem {
  /** Unique across every group. */
  id: string;
  /** Its name. Cut short with an ellipsis when it doesn't fit; the full name shows on hover. */
  label: string;
  /** An icon before the name. */
  icon?: IconName;
  /** Something else before the name, such as a client's Avatar. Used when there is no icon. */
  leading?: ReactNode;
  /** A quiet count after the name: how many sites, how many things due. */
  count?: number;
}

/** A labelled group of places: "Weftly", "Clients". */
export interface SettingsNavGroup {
  label: string;
  items: readonly SettingsNavItem[];
}

export interface SettingsNavProps {
  groups: readonly SettingsNavGroup[];
  /** The place shown. Pass this to control it from outside. */
  value?: string;
  /** The place shown at first when the nav manages itself. Defaults to the first. */
  defaultValue?: string;
  /** Called with the place chosen by click, Enter or Space. */
  onValueChange?: (id: string) => void;
  /** What the nav is, for screen readers: "Settings sections". */
  label: string;
  className?: string;
}

/**
 * The sidebar of a settings page: places in labelled groups. It is one Tab stop; the arrow keys, Home and End
 * move between places, and Enter or Space opens one. The place shown is marked as current. A List as a nav.
 */
export function SettingsNav({
  groups,
  value,
  defaultValue,
  onValueChange,
  label,
  className,
}: SettingsNavProps) {
  const first = groups.flatMap((g) => g.items)[0]?.id ?? "";
  return (
    <List
      as="nav"
      label={label}
      className={cx("w-setnav", className)}
      value={value}
      defaultValue={defaultValue ?? first}
      onValueChange={onValueChange}
      groups={groups.map((g) => ({
        label: g.label,
        items: g.items.map((it) => ({
          id: it.id,
          name: it.label,
          icon: it.icon,
          title: it.label,
          hint: it.count === undefined ? undefined : String(it.count),
          leading: it.leading && (
            <span className="lead" aria-hidden="true">
              {it.leading}
            </span>
          ),
        })),
      }))}
    />
  );
}
