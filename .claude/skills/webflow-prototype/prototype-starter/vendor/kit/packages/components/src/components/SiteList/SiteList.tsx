// Home's sites as rows, after the dense lists in Linear and Ace's Teamloom: one aligned line per site, faint hairlines
// between them, a quiet heading row, and the menu on hover, ⋯, a right-click or ⇧F10. Keyboard as Base UI's lists
// (@base-ui/react 1.9.0): one Tab stop, ↑ ↓ Home End move, Enter opens.
import { useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { cx } from "../../lib/cx";
import { Avatar } from "../Avatar/Avatar";
import type { IconName } from "../../icons";
import { Icon } from "../Icon/Icon";
import { IconButton } from "../IconButton/IconButton";
import { Menu, WithTooltip, type MenuItem } from "../Overlays/Overlays";
import { Tag, type Tone } from "../Status/Status";

export interface SiteListItem {
  id: string;
  name: string;
  /** Where it is: "brightbakes.com". Cut short first when the row is narrow. */
  domain?: string;
  /** A picture for its mark, such as its icon. Without one, its initial. */
  image?: string;
  /** What it's made with: an icon and its name ("Webflow"). */
  platform?: { icon: IconName; label: string };
  /** What's next for it, as a tag: "Due 2 Dec" (amber when due soon, red when late). */
  next?: { label: string; tone?: Tone };
  /** The last change: "Pushed 2 min ago". */
  last?: string;
  /** Something to sort out that doesn't stop it working, as an amber tag after its name: "Shares port 3000". */
  flag?: string;
  /** What the flag means in full, as its tooltip: "Shares port 3000 with Example site". */
  flagWhy?: string;
}

export interface SiteListProps {
  items: readonly SiteListItem[];
  /** The list's name for screen readers: "Sites". */
  label: string;
  /** Opens a site: a click on its row, or Enter. */
  onOpen?: (id: string) => void;
  /** A site's menu, from ⋯, a right-click or ⇧F10. Without it the rows have no menu. */
  menu?: (item: SiteListItem) => readonly (MenuItem | "separator")[];
  /** Called with the site and the menu item chosen. */
  onMenuSelect?: (id: string, choice: string) => void;
  /** The quiet row of column names above the sites. On by default. */
  head?: boolean;
  /** Shown in place of the rows when there are none. */
  empty?: ReactNode;
  className?: string;
}

type Open = { id: string; at?: { x: number; y: number } };

/**
 * Sites as rows: the site (its mark, name and domain), what it's made with, what's next and the last change. Narrow
 * lists drop the last change, then what it's made with. One Tab stop; ↑ ↓ Home End move between sites, Enter opens one.
 */
export function SiteList({
  items,
  label,
  onOpen,
  menu,
  onMenuSelect,
  head = true,
  empty,
  className,
}: SiteListProps) {
  const root = useRef<HTMLDivElement>(null);
  // The ⋯ that opened the menu, which it hangs from.
  const anchor = useRef<HTMLButtonElement | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const stop = items.some((i) => i.id === focused) ? focused : items[0]?.id;

  if (!items.length) return <div className={cx("w-sites", className)}>{empty}</div>;

  const rows = () => [...(root.current?.querySelectorAll<HTMLElement>("[data-site]") ?? [])];
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number, item: SiteListItem) => {
    if (menu && (e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey))) {
      e.preventDefault();
      const r = e.currentTarget.getBoundingClientRect();
      setOpen({ id: item.id, at: { x: r.left + 24, y: r.bottom } });
      return;
    }
    const last = items.length - 1;
    const next =
      e.key === "ArrowDown"
        ? Math.min(last, index + 1)
        : e.key === "ArrowUp"
          ? Math.max(0, index - 1)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : null;
    if (next === null) return;
    e.preventDefault();
    setFocused(items[next]?.id ?? null);
    rows()[next]?.focus();
  };
  const onContextMenu = (e: MouseEvent, item: SiteListItem) => {
    if (!menu) return;
    e.preventDefault();
    setOpen({ id: item.id, at: { x: e.clientX, y: e.clientY } });
  };
  const opened = open && items.find((i) => i.id === open.id);

  return (
    <div ref={root} className={cx("w-sites", className)}>
      <div className="w-sites-grid">
        {head && (
          <div className="w-sites-head" aria-hidden="true">
            <span>Site</span>
            <span className="pf">Made with</span>
            <span>Next</span>
            <span className="ls">Last change</span>
            <span />
          </div>
        )}
        <div role="list" aria-label={label} className="w-sites-list">
          {items.map((item, index) => (
            <div
              key={item.id}
              role="listitem"
              className={cx("w-site", open?.id === item.id && "is-open")}
              onContextMenu={(e) => onContextMenu(e, item)}
            >
              {/* eslint-disable-next-line no-restricted-syntax -- a row of aligned columns that opens a site: no library
                part draws columns, and List's rows are single-line */}
              <button
                type="button"
                data-site=""
                tabIndex={item.id === stop ? 0 : -1}
                className="w-site-main"
                aria-label={[
                  item.name,
                  item.domain,
                  item.flag,
                  item.platform?.label,
                  item.next?.label,
                  item.last,
                ]
                  .filter(Boolean)
                  .join(", ")}
                onClick={() => onOpen?.(item.id)}
                onFocus={() => setFocused(item.id)}
                onKeyDown={(e) => onKeyDown(e, index, item)}
              >
                <span className="st">
                  <Avatar name={item.name} src={item.image} alt="" />
                  <span className="nm" title={item.name}>
                    {item.name}
                  </span>
                  {item.domain && (
                    <span className="dm" title={item.domain}>
                      {item.domain}
                    </span>
                  )}
                  {item.flag &&
                    (item.flagWhy ? (
                      <WithTooltip text={item.flagWhy}>
                        <span className="fl">
                          <Tag tone="warn" icon="alert">
                            {item.flag}
                          </Tag>
                        </span>
                      </WithTooltip>
                    ) : (
                      <span className="fl">
                        <Tag tone="warn" icon="alert">
                          {item.flag}
                        </Tag>
                      </span>
                    ))}
                </span>
                <span className="pf">
                  {item.platform && (
                    <>
                      <Icon name={item.platform.icon} size={14} />
                      <span>{item.platform.label}</span>
                    </>
                  )}
                </span>
                <span className="nx">
                  {item.next && <Tag tone={item.next.tone ?? "neutral"}>{item.next.label}</Tag>}
                </span>
                <span className="ls">{item.last}</span>
                <span aria-hidden="true" />
              </button>
              {menu && (
                <span className="mo">
                  <IconButton
                    icon="more"
                    size="sm"
                    label={`More for ${item.name}`}
                    tabIndex={-1}
                    aria-haspopup="menu"
                    aria-expanded={open?.id === item.id}
                    onClick={(e) => {
                      anchor.current = e.currentTarget;
                      setOpen(open?.id === item.id ? null : { id: item.id });
                    }}
                  />
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
      {opened && menu && (
        <Menu
          label={`${opened.name} menu`}
          anchor={open.at ? undefined : anchor}
          at={open.at}
          items={menu(opened)}
          onClose={() => {
            setOpen(null);
            rows()[items.indexOf(opened)]?.focus();
          }}
          onSelect={(choice) => onMenuSelect?.(opened.id, choice)}
        />
      )}
    </div>
  );
}
