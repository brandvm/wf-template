import { useCallback, useRef, useState, type ReactNode } from "react";
import { cx } from "../../lib/cx";
import { Icon } from "../Icon/Icon";
import { Mark } from "../Mark/Mark";
import { Menu } from "../Overlays/Overlays";

export const HOME = "Home";

/** A logo menu item with a shortcut, drawn with key icons: "mod+K". */
export interface TitleBarMenuItem {
  id: string;
  label: string;
  shortcut?: string;
  /** A dot beside it: something waits here (an update ready to install). */
  dot?: boolean;
}

export interface TitleBarProps {
  /** The logo menu's items: names, `{ id, label, shortcut, dot }`, or "separator". */
  menu?: readonly (string | TitleBarMenuItem | "separator")[];
  /** Called with the item's id (a plain name is its own id). */
  onMenuSelect?: (item: string) => void;
  /** A dot on the logo: one of its items waits for you (an update ready). */
  menuDot?: boolean;
  /** The open clients: a ClientTabs. */
  tabs?: ReactNode;
  /**
   * The window's close, minimise and zoom buttons. "drawn" draws stand-ins (for the docs); "native" leaves their
   * space empty for the real ones macOS draws on top; "none" leaves no space, as in full screen.
   */
  windowControls?: "drawn" | "native" | "none";
}

const MENU = [
  { id: "home", label: "Home", shortcut: "mod+shift+H" },
  { id: "palette", label: "Command palette", shortcut: "mod+K" },
  { id: "settings", label: "Weftly settings", shortcut: "mod+," },
  "separator",
  { id: "accounts", label: "Accounts" },
  { id: "shortcuts", label: "Keyboard shortcuts" },
  { id: "help", label: "Help" },
  "separator",
  { id: "updates", label: "Check for updates" },
] as const;

/** A hairline between the bar's groups. */
const Sep = () => <span className="w-bar-sep" aria-hidden="true" />;

/** The toolbar's groups: the lenses, the lens's own controls in the flexible middle, then the right end. */
function Groups({
  lenses,
  children,
  right,
}: {
  lenses?: ReactNode;
  children?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <>
      {lenses}
      {lenses && children && <Sep />}
      <div className="w-tb-mid">{children}</div>
      {right && (
        <>
          <Sep />
          <div className="w-tb-right">{right}</div>
        </>
      )}
    </>
  );
}

/**
 * The window's title bar, 38 px in both densities: the window buttons, the logo menu (the app), then the open
 * clients as tabs and "+". It moves the window: every control in it takes clicks, and its empty space drags.
 */
export function TitleBar({
  menu = MENU,
  onMenuSelect,
  menuDot = false,
  tabs,
  windowControls = "drawn",
}: TitleBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const logo = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  return (
    <div className={cx("w-titlebar", windowControls === "none" && "bare")}>
      {windowControls === "drawn" && (
        <div className="w-lights" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
      )}
      {windowControls === "native" && <div className="w-lights native" aria-hidden="true" />}
      <button
        ref={logo}
        type="button"
        className={cx("w-logo", menuDot && "dot")}
        aria-label={menuDot ? "Weftly menu, an update is ready" : "Weftly menu"}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(!menuOpen)}
      >
        <Mark size={20} />
        <Icon name="chevron-down" size={12} />
      </button>
      {menuOpen && (
        <Menu
          anchor={logo}
          onClose={closeMenu}
          label="Weftly menu"
          minWidth={240}
          onSelect={(id) => onMenuSelect?.(id)}
          items={menu.map((entry) =>
            entry === "separator" ? entry : typeof entry === "string" ? { id: entry, label: entry } : entry,
          )}
        />
      )}
      {tabs}
    </div>
  );
}

export interface ToolbarProps {
  /** How you look at the client: a LensSwitch, at the toolbar's left end so it never moves. */
  lenses?: ReactNode;
  /** The lens's own controls, which take the flexible middle: page controls and breakpoints for the site. */
  children?: ReactNode;
  /** The right end: teammates, your avatar, Share and the right panel's toggle. */
  right?: ReactNode;
}

/**
 * The client's own bar, full width under the title bar, in every lens: the lenses, the lens's own controls, then
 * people, Share and the right panel's toggle, with hairlines between the groups. 32 px Compact, 36 Relaxed. Its empty
 * space moves the window too, like Safari's toolbar.
 */
export function Toolbar({ lenses, children, right }: ToolbarProps) {
  return (
    <div className="w-titlebar w-toolbar" role="toolbar" aria-label="Client">
      <Groups lenses={lenses} right={right}>
        {children}
      </Groups>
    </div>
  );
}
