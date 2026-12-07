import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import { cx } from "../../lib/cx";
import { Popup } from "../../lib/Popup";
import { rovingIndex } from "../../lib/roving";
import type { IconName } from "../../icons";
import { Icon } from "../Icon/Icon";
import { IconButton } from "../IconButton/IconButton";
import { Dot, Kbd, Shortcut, type Tone } from "../Status/Status";

/* ---------- Menu ---------- */
// Behaviour checked against Base UI 1.9.0 (@base-ui/react, Menu) and shadcn's Dropdown Menu, 2026-11-20.

export interface MenuItem {
  id: string;
  label: string;
  icon?: IconName;
  /** Something other than an icon before the label, like an avatar or a swatch. */
  leading?: ReactNode;
  /** A status dot before the label, in place of an icon: an environment's state. */
  tone?: Tone;
  /** A dot after the label: something waits here (an update ready to install). */
  dot?: boolean;
  /** A shortcut shown on the right, drawn with key icons: "⇧⌘O" or "shift+mod+O". */
  shortcut?: string;
  /** Said quietly on the right: "Signed in", "acme.webflow.io". */
  note?: string;
  /** A second, quieter line under the label: what choosing it would do now ("2 commits to push", "Up to date"). */
  detail?: string;
  /**
   * Makes the item one of a set you pick from (`menuitemradio`): true for the current one, which is focused first
   * and marked with a check (a note, when it has one, takes the check's place). With `kind: "checkbox"`, an
   * on/off item instead.
   */
  checked?: boolean;
  /**
   * What `checked` means: "radio" (the default) for one of a set, which closes a floating menu when chosen;
   * "checkbox" for an on/off item (`menuitemcheckbox`), which leaves it open so several can be toggled.
   */
  kind?: "radio" | "checkbox";
  /** Removes or deletes something: drawn in red. */
  danger?: boolean;
  disabled?: boolean;
}

export interface MenuProps {
  /** `"separator"` draws a hairline between groups. Or give MenuItem, MenuLabel and `<hr />` children. */
  items?: readonly (MenuItem | "separator")[];
  /** MenuItem, MenuLabel and `<hr />`, for a menu with groups or a footer. Drawn after `items`. */
  children?: ReactNode;
  /** Called with the chosen item's id. A floating menu has closed by then, and focus is back on its anchor. */
  onSelect?: (id: string) => void;
  /** An optional header, e.g. who you are signed in as. */
  head?: ReactNode;
  /** The menu's name for screen readers. */
  label: string;
  /**
   * Floats the menu under this control, like a dropdown: it lines up with the control's near edge, closes on
   * Escape, Tab, a click outside or a choice, and gives focus back to the control.
   */
  anchor?: RefObject<HTMLElement | null>;
  /** Floats the menu at a pointer position instead, as a right-click opens it. Scrolling closes it. */
  at?: { x: number; y: number };
  /** Called when a floating menu closes, chosen from or not. Required with `anchor` or `at`. */
  onClose?: () => void;
  /** A floating menu's least width in px; it is never narrower than its anchor. 180 by default. */
  minWidth?: number;
  /** No surface of its own: for a menu that sits inside a popover, under a search field. */
  flat?: boolean;
  className?: string;
}

interface MenuContextValue {
  /** Runs a choice: closes a floating menu (focus back on its anchor) unless `stay`, then reports it. */
  choose: (id: string, run?: () => void, stay?: boolean) => void;
  /** The menu floats: its items take focus as the pointer moves over them, so one item is ever highlighted. */
  floating: boolean;
}
const MenuContext = createContext<MenuContextValue | null>(null);

export interface MenuItemProps extends MenuItem {
  /** Called when this item is chosen, before the menu's own onSelect. */
  onSelect?: () => void;
  className?: string;
}

/** One item in a Menu. Use it as a Menu's child for menus with groups, custom rows or a footer. */
export function MenuItem({
  id,
  label,
  icon,
  leading,
  tone,
  dot,
  shortcut,
  note,
  detail,
  checked,
  kind = "radio",
  danger,
  disabled,
  onSelect,
  className,
}: MenuItemProps) {
  const menu = useContext(MenuContext);
  const checkable = checked !== undefined;
  const checkbox = checkable && kind === "checkbox";
  return (
    <button
      type="button"
      role={checkbox ? "menuitemcheckbox" : checkable ? "menuitemradio" : "menuitem"}
      aria-checked={checkable ? checked : undefined}
      disabled={disabled}
      data-id={id}
      className={cx("w-mi", checked && "on", danger && "danger", detail && "two", className)}
      onClick={() => (menu ? menu.choose(id, onSelect, checkbox) : onSelect?.())}
      onPointerMove={(e) => {
        if (menu?.floating && !disabled && document.activeElement !== e.currentTarget)
          e.currentTarget.focus({ preventScroll: true });
      }}
    >
      {icon ? <Icon name={icon} size={14} /> : tone ? <Dot tone={tone} /> : leading}
      {detail ? (
        <span className="lines">
          <span className="tx">{label}</span>
          <span className="d" title={detail}>
            {detail}
          </span>
        </span>
      ) : (
        <span className="tx">{label}</span>
      )}
      {dot && <Dot tone="accent" />}
      {note && (
        <span className="k" title={note}>
          {note}
        </span>
      )}
      {shortcut && (
        <span className="k">
          <Shortcut keys={shortcut.split("+")} />
        </span>
      )}
      {checked && !note && !shortcut && (
        <span className="chk">
          <Icon name="check" size={12} />
        </span>
      )}
    </button>
  );
}

/** A quiet heading over a group of items in a Menu: "Signed in to GitHub as sam", "Variables". */
export function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="grp">{children}</div>;
}

/** How long typed letters keep adding to one search before the next letter starts a new one. */
const TYPEAHEAD_MS = 750;

interface Typeahead {
  /** The letters typed so far in this search. */
  text: string;
  /** The item focused when the search began; matching starts after it. */
  start: number;
  /** The item the search last moved to. */
  match: number;
  timer?: ReturnType<typeof setTimeout>;
}

/**
 * Type-ahead, as Base UI's: a letter moves to the next enabled item whose label starts with what has been typed in
 * the last 750 ms; the same letter again cycles through the items starting with it. Space continues a search
 * already under way, and chooses otherwise. Returns whether it handled the key.
 */
function typeahead(state: Typeahead, e: KeyboardEvent, items: readonly HTMLElement[], at: number): boolean {
  const key = e.key;
  if (key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return false;
  if (key === " " && !state.text) return false;
  e.preventDefault();
  const labels = items.map((el) =>
    (el.querySelector(".tx")?.textContent ?? el.textContent ?? "").trim().toLowerCase(),
  );
  const letter = key.toLowerCase();
  if (!state.text) state.start = at;
  // Pressing one letter again moves on to the next item starting with it, unless a label doubles its first letter
  // ("Llama"), when it spells instead.
  const repeats = labels.every((l) => l[0] !== l[1]);
  if (repeats && state.text === letter) {
    state.text = "";
    state.start = state.match;
  }
  state.text += letter;
  clearTimeout(state.timer);
  state.timer = setTimeout(() => {
    state.text = "";
  }, TYPEAHEAD_MS);
  for (let offset = 1; offset <= items.length; offset++) {
    const i = (((state.start + offset) % items.length) + items.length) % items.length;
    if (labels[i]?.startsWith(state.text)) {
      state.match = i;
      items[i]?.focus();
      return true;
    }
  }
  if (key !== " ") state.text = "";
  return true;
}

/**
 * A short list of actions on the raised surface. Up to about seven items. With `anchor` (or `at`) it floats
 * under its control as a dropdown; without, it sits in place (inside a popover, say). The arrow keys (wrapping),
 * Home and End move between its enabled items, and typing a label's first letters moves to it; nothing else inside
 * handles them. Submenus are not supported.
 */
export function Menu({
  items = [],
  children,
  onSelect,
  head,
  label,
  anchor,
  at,
  onClose,
  minWidth,
  flat = false,
  className,
}: MenuProps) {
  const root = useRef<HTMLDivElement>(null);
  const typed = useRef<Typeahead>({ text: "", start: -1, match: -1 });
  useEffect(() => () => clearTimeout(typed.current.timer), []);
  const floating = anchor !== undefined || at !== undefined;
  // One close for the menu's life: the floating surface focuses its first item again whenever this changes, which a
  // re-render (a checkbox item toggled) must not do.
  const latestClose = useRef(onClose);
  useLayoutEffect(() => {
    latestClose.current = onClose;
  });
  const close = useCallback(() => latestClose.current?.(), []);

  const context: MenuContextValue = {
    floating,
    choose: (id, run, stay) => {
      if (floating && !stay) {
        // Focus goes back to the control first, so anything the choice opens (a dialog) returns it there.
        anchor?.current?.focus();
        onClose?.();
      }
      run?.();
      onSelect?.(id);
    },
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const el = floating ? (e.currentTarget as HTMLElement) : root.current;
    const buttons = [...(el?.querySelectorAll<HTMLElement>(".w-mi:not([disabled])") ?? [])];
    const at = buttons.indexOf(document.activeElement as HTMLElement);
    // Letters are the items' only while one of them (or the menu itself) has focus, never a field in its head.
    const target = e.target as HTMLElement;
    if ((buttons.includes(target) || target === el) && typeahead(typed.current, e, buttons, at)) return;
    const next = rovingIndex(e.key, at, buttons.length);
    if (next === null) return;
    e.preventDefault();
    buttons[next]?.focus();
  };

  const body = (
    <MenuContext.Provider value={context}>
      {head && <div className="head">{head}</div>}
      {items.map((item, i) =>
        item === "separator" ? <hr key={`sep-${i}`} /> : <MenuItem key={item.id} {...item} />,
      )}
      {children}
    </MenuContext.Provider>
  );

  if (floating)
    return (
      <Popup
        anchor={anchor}
        at={at}
        onClose={close}
        minWidth={minWidth}
        label={label}
        role="menu"
        className={cx("w-menu", className)}
        onKeyDown={onKeyDown}
      >
        {body}
      </Popup>
    );
  return (
    // Keys are handled here for every item inside; the items themselves are the focusable controls.
    // eslint-disable-next-line jsx-a11y/interactive-supports-focus
    <div
      ref={root}
      className={cx("w-menu", flat && "flat", className)}
      role="menu"
      aria-label={label}
      onKeyDown={onKeyDown}
    >
      {body}
    </div>
  );
}

/* ---------- Command palette ---------- */

export interface PaletteItem {
  id: string;
  label: string;
  /** An icon before the label. */
  icon?: IconName;
  /** Something else before the label: a file's icon. */
  leading?: ReactNode;
  /** A status dot before the label. */
  dot?: Tone;
  /** The current value or a note, on the right: "current", "production", a file's folder. */
  note?: string;
  /** The shortcut keys. */
  keys?: readonly string[];
  /** More words typing finds it by, not shown: a page's path, a client's site. */
  keywords?: readonly string[];
}

export interface PaletteGroup {
  title?: string;
  items: readonly PaletteItem[];
}

export interface CommandPaletteProps {
  groups: readonly PaletteGroup[];
  /** Called when an item is chosen with Enter or a click. */
  onRun?: (id: string) => void;
  /** Called on Escape. */
  onClose?: () => void;
  /** Called on Backspace in an empty field, to back out of a list. */
  onBack?: () => void;
  /**
   * Called with the text as it is typed. With it, the palette shows `groups` as given and the owner ranks them
   * (Go to file's fuzzy match); without it, the palette filters by label and keywords itself.
   */
  onQueryChange?: (query: string) => void;
  /** How an item's label is drawn: its matched letters picked out, say. Plain text by default. */
  renderLabel?: (item: PaletteItem, query: string) => ReactNode;
  /** The list you are inside, shown as a chip in the field. */
  crumb?: string;
  placeholder?: string;
  /** The palette's name for screen readers. */
  label?: string;
  /** The field's name for screen readers. */
  inputLabel?: string;
  /** The results' name for screen readers. */
  listLabel?: string;
  /** Said when nothing matches, given the typed text. */
  empty?: (query: string) => string;
  /** The field takes focus as the palette opens. */
  autoFocus?: boolean;
  /** The key hints in the footer. */
  hints?: readonly (readonly [keys: readonly string[], label: string])[];
  className?: string;
}

/**
 * Matches at the start of a name come before matches inside one ("but" finds Button before IconButton), each in the
 * order given. Leading punctuation doesn't count, so "sec" starts "<section>".
 */
export function rank<T extends { label: string }>(items: readonly T[], query: string): T[] {
  if (!query) return [...items];
  const starts = (it: T) =>
    it.label
      .toLowerCase()
      .replace(/^[^a-z0-9]+/, "")
      .startsWith(query);
  return [...items.filter(starts), ...items.filter((it) => !starts(it))];
}

// Behaviour checked against shadcn's Command (cmdk) and Base UI 1.9.0's Combobox list, 2026-11-20.
/**
 * Every action, page and client by name. Typing filters; the arrows move (wrapping), Home and End jump to the first
 * and last result, Enter runs. Focus stays in the field; the highlighted result is its aria-activedescendant.
 */
export function CommandPalette({
  groups,
  onRun,
  onClose,
  onBack,
  onQueryChange,
  renderLabel,
  crumb,
  placeholder = "Type a command, a page or a client",
  label = "Command palette",
  inputLabel = "Command",
  listLabel = "Results",
  empty = (q) => `Nothing matches “${q}”`,
  autoFocus = false,
  hints = [],
  className,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<string | null>(null);
  const listId = useId();
  const q = query.trim().toLowerCase();
  const ranked = onQueryChange !== undefined;

  const shown = useMemo(
    () =>
      groups
        .map((g) => ({
          ...g,
          items: ranked
            ? g.items
            : rank(
                g.items.filter(
                  (it) =>
                    !q ||
                    it.label.toLowerCase().includes(q) ||
                    (it.keywords ?? []).some((k) => k.toLowerCase().includes(q)),
                ),
                q,
              ),
        }))
        .filter((g) => g.items.length > 0),
    [groups, q, ranked],
  );
  const flat = shown.flatMap((g) => g.items);
  // The highlighted item: the one last moved to, if it is still showing; otherwise the first.
  const current = flat.find((it) => it.id === active) ?? flat[0];
  const optionId = (id: string) => `${listId}-${id}`;

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // Home and End move the highlight, as cmdk's do, not the caret: the field holds a few words at most.
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End") {
      const next = rovingIndex(e.key, current ? flat.indexOf(current) : -1, flat.length);
      const item = next === null ? undefined : flat[next];
      if (item) {
        e.preventDefault();
        setActive(item.id);
        document.getElementById(optionId(item.id))?.scrollIntoView?.({ block: "nearest" });
      }
    } else if (e.key === "Enter" && current) {
      e.preventDefault();
      onRun?.(current.id);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose?.();
    } else if (e.key === "Backspace" && query === "") {
      onBack?.();
    }
  };

  return (
    <div className={cx("w-pal", className)} role="dialog" aria-label={label}>
      <div className="in">
        <Icon name="search" />
        {crumb && (
          <span className="crumb">
            <span className="tx">{crumb}</span>
          </span>
        )}
        <input
          role="combobox"
          aria-label={inputLabel}
          aria-expanded="true"
          aria-controls={listId}
          aria-autocomplete={ranked ? "list" : undefined}
          aria-activedescendant={current ? optionId(current.id) : undefined}
          placeholder={placeholder}
          // A palette opens to be typed into.
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus={autoFocus}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (ranked) setActive(null);
            onQueryChange?.(e.target.value);
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      {/* With no results there is no listbox to name: the list holds the empty state, said politely as it appears. */}
      <div
        className="list"
        id={listId}
        role={flat.length > 0 ? "listbox" : undefined}
        aria-label={flat.length > 0 ? listLabel : undefined}
      >
        {shown.map((g, gi) => (
          // A titled group is a named group, its heading read once as the group's name; an untitled one is just rows.
          <div
            key={g.title ?? gi}
            className="grp"
            role={g.title ? "group" : undefined}
            aria-labelledby={g.title ? `${listId}-g${gi}` : undefined}
          >
            {g.title && (
              <div className="g" id={`${listId}-g${gi}`} aria-hidden="true">
                {g.title}
              </div>
            )}
            {g.items.map((it) => {
              const on = it.id === current?.id;
              return (
                // The field keeps focus; these are chosen with the arrow keys and Enter there.
                // eslint-disable-next-line jsx-a11y/click-events-have-key-events
                <div
                  key={it.id}
                  id={optionId(it.id)}
                  role="option"
                  tabIndex={-1}
                  aria-selected={on}
                  className={cx("it", on && "on")}
                  onPointerMove={() => setActive(it.id)}
                  onClick={() => onRun?.(it.id)}
                >
                  {it.icon ? <Icon name={it.icon} size={14} /> : it.leading}
                  {it.dot && <Dot tone={it.dot} />}
                  <span className="tx">{renderLabel ? renderLabel(it, query) : it.label}</span>
                  {it.note && (
                    <span className="cur" title={it.note}>
                      {it.note}
                    </span>
                  )}
                  {it.keys && (
                    <span style={{ marginLeft: it.note ? 12 : "auto" }}>
                      <Kbd keys={it.keys} />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ))}
        {flat.length === 0 && (
          <div className="g" role="status">
            {empty(query.trim())}
          </div>
        )}
      </div>
      {hints.length > 0 && (
        <div className="ft">
          {hints.map(([keys, label]) => (
            <span key={label}>
              <Kbd keys={keys} /> {label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Dialog ---------- */
// Behaviour checked against Base UI 1.9.0 (@base-ui/react, Dialog and AlertDialog), 2026-11-20.

export interface DialogProps {
  title: string;
  /** One or two sentences. Fields can point at it with `textId` for their description. */
  text?: ReactNode;
  /** The id of the text's paragraph, for a field's aria-describedby. One is made when it's left out. */
  textId?: string;
  /** Fields. */
  children?: ReactNode;
  /**
   * Children straight under the heading, without the body's padding and gap: for a dialog with its own regions
   * (a search over a scrolling list).
   */
  flush?: boolean;
  /** Cancel (ghost) then the primary button; anything before them (a note, a spacer) sits at the start. */
  actions?: ReactNode;
  /** Called on Escape. Leave it out when a Modal around the dialog already closes on Escape. */
  onClose?: () => void;
  /** "wide" for a dialog that shows code or a diff: 640 px rather than 440. */
  size?: "default" | "wide";
  /**
   * A confirmation that interrupts (removing something, losing work): `role="alertdialog"`. Its safe action takes
   * focus first: the element marked `data-autofocus`, or else the first button in `actions` (Cancel). Its Modal
   * doesn't close on a click outside it; Escape still cancels.
   */
  alert?: boolean;
  className?: string;
  ref?: Ref<HTMLDivElement>;
}

/** A question that needs an answer before you carry on. */
export function Dialog({
  title,
  text,
  textId,
  children,
  flush = false,
  actions,
  onClose,
  size = "default",
  alert = false,
  className,
  ref,
}: DialogProps) {
  const titleId = useId();
  const madeTextId = useId();
  const descId = textId ?? madeTextId;
  const foot = useRef<HTMLDivElement>(null);
  // Marks the safe action before the Modal around the dialog runs its own effect (a child's layout effect runs
  // first) and focuses whatever carries data-autofocus.
  useLayoutEffect(() => {
    const box = foot.current?.parentElement;
    if (!alert || !box || box.querySelector("[data-autofocus]")) return;
    foot.current?.querySelector("button:not(:disabled)")?.setAttribute("data-autofocus", "");
  }, [alert]);
  return (
    // Escape is caught here for anything focused inside the dialog.
    <div
      ref={ref}
      className={cx("w-dialog", size === "wide" && "wide", className)}
      role={alert ? "alertdialog" : "dialog"}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={text ? descId : undefined}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose?.();
      }}
    >
      <div className="dh">
        <div id={titleId} className="w-t-head">
          {title}
        </div>
        {text && <p id={descId}>{text}</p>}
      </div>
      {children && (flush ? children : <div className="db">{children}</div>)}
      {actions && (
        <div ref={foot} className="df">
          {actions}
        </div>
      )}
    </div>
  );
}

/* ---------- Notice ---------- */
// Behaviour checked against Base UI 1.9.0 (@base-ui/react, Toast), 2026-11-20.

export interface NoticeProps {
  /** What happened. */
  title: string;
  /** The detail, or the next step. */
  text?: string;
  /**
   * Errors are announced at once. "warn" is for something that worked but needs a look (a teammate left out);
   * "info" is something under way, not yet done, in the plain text colour.
   */
  tone?: "ok" | "info" | "warn" | "err";
  /** The icon, when the tone's own (a tick, an info mark, a warning) says less than it could: a download. */
  icon?: IconName;
  /** The technical message, shown in mono under the plain words. */
  raw?: string;
  /** At most one fix, plus Copy error. */
  actions?: ReactNode;
  onDismiss?: () => void;
}

/**
 * A short message in the corner. Errors say what happened in plain words and offer one fix. An error is an alert,
 * read out at once over whatever is being said; anything else is a status, read when the reader is next idle.
 * Each is read whole when it changes.
 */
export function Notice({ title, text, tone = "ok", icon, raw, actions, onDismiss }: NoticeProps) {
  const err = tone === "err";
  return (
    <div
      className={cx("w-notice", tone !== "ok" && tone)}
      role={err ? "alert" : "status"}
      // The roles imply these; said outright for screen readers that read only the attributes.
      aria-live={err ? "assertive" : "polite"}
      aria-atomic="true"
    >
      <span className="ic">
        <Icon name={icon ?? (tone === "ok" ? "check" : tone === "info" ? "info" : "alert")} size={16} />
      </span>
      <span className="t">
        <b>{title}</b>
        {text && <span>{text}</span>}
        {raw && <pre className="raw">{raw}</pre>}
        {actions && <span className="acts">{actions}</span>}
      </span>
      <IconButton icon="close" label="Dismiss" size="sm" onClick={onDismiss} />
    </div>
  );
}

/* ---------- Tooltip ---------- */
// Behaviour checked against Base UI 1.9.0 (@base-ui/react, Tooltip and Tooltip.Provider), 2026-11-20.

/** The name of a control and its shortcut. This is the surface; WithTooltip shows it after a 500 ms rest. */
export function Tooltip({
  text,
  keys = [],
  wide = false,
  keysAs = "chips",
  id,
  className,
  style,
}: {
  text: string;
  /** For the control's aria-describedby. */
  id?: string;
  keys?: readonly string[];
  /** A sentence rather than a name: wraps at 280 px. */
  wide?: boolean;
  /** The shortcut as key chips, or written inline as a menu does (a segmented control's options). */
  keysAs?: "chips" | "inline";
  /** For placing it: a segmented control puts it under the option it names. */
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span id={id} className={cx("w-tip", wide && "wide", className)} role="tooltip" style={style}>
      {text}
      {keys.length > 0 && (keysAs === "inline" ? <Shortcut keys={keys} /> : <Kbd keys={keys} />)}
    </span>
  );
}

export interface WithTooltipProps {
  /** The control's name. */
  text: string;
  /** Its shortcut. */
  keys?: readonly string[];
  /** The control the tooltip describes. */
  children: ReactNode;
  /** How long the pointer must rest before it shows, in ms. None when another tooltip closed in the last 300 ms. */
  delay?: number;
  /** Where it shows. Below for controls at the top of the window, where above would be off screen. */
  placement?: "above" | "below";
  /**
   * For a sentence rather than a name (the full text behind a shortened status line): it wraps at 280 px and
   * lines up with the start of its control instead of its middle, so it stays on screen at a window's edge.
   */
  wide?: boolean;
}

/** A tooltip opened this soon after another closed shows at once: moving along a toolbar reads each name. */
const TOOLTIP_SKIP_MS = 300;
/** When the last tooltip closed, shared by every WithTooltip as Base UI's Tooltip.Provider group shares it. */
let tooltipClosedAt = -Infinity;

/**
 * Shows a tooltip above its child after the pointer rests on it (at once when moving from a neighbour's), or as soon
 * as it gets keyboard focus. A press, the pointer leaving, blur or Escape hide it. While it shows, the child is
 * described by it (aria-describedby).
 */
export function WithTooltip({
  text,
  keys,
  children,
  delay = 500,
  placement = "above",
  wide = false,
}: WithTooltipProps) {
  const [open, setOpen] = useState<false | "rest" | "now">(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const host = useRef<HTMLSpanElement>(null);
  // A press focuses the control too; only keyboard focus should show the tooltip.
  const pressing = useRef(false);
  const tipId = useId();
  useEffect(() => () => clearTimeout(timer.current), []);

  // The control is the child (or, for plain text, the anchor itself); it is described by the tooltip while it shows.
  useLayoutEffect(() => {
    const anchor = host.current;
    const first = anchor?.firstElementChild;
    const trigger = first && first.id !== tipId ? first : anchor;
    if (!open || !trigger) return;
    const ids = (trigger.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean);
    trigger.setAttribute("aria-describedby", [...ids, tipId].join(" "));
    return () => {
      const left = (trigger.getAttribute("aria-describedby") ?? "")
        .split(" ")
        .filter((t) => t && t !== tipId);
      if (left.length) trigger.setAttribute("aria-describedby", left.join(" "));
      else trigger.removeAttribute("aria-describedby");
    };
  }, [open, tipId]);

  const hide = () => {
    clearTimeout(timer.current);
    if (open) tooltipClosedAt = Date.now();
    setOpen(false);
  };
  return (
    // Escape is caught here for the control inside; the span itself is not a control.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <span
      ref={host}
      className={cx("w-tip-anchor", placement === "below" && "below", wide && "wide")}
      onPointerEnter={() => {
        clearTimeout(timer.current);
        if (Date.now() - tooltipClosedAt < TOOLTIP_SKIP_MS) setOpen("now");
        else timer.current = setTimeout(() => setOpen("rest"), delay);
      }}
      onPointerLeave={() => {
        pressing.current = false;
        hide();
      }}
      onPointerDown={() => {
        pressing.current = true;
        hide();
      }}
      onPointerUp={() => {
        pressing.current = false;
      }}
      onFocus={() => {
        if (!pressing.current) setOpen("rest");
        pressing.current = false;
      }}
      onBlur={hide}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        // The tooltip is the top layer: Escape hides it, and a second one reaches the dialog or menu under it.
        e.stopPropagation();
        clearTimeout(timer.current);
        setOpen(false);
      }}
    >
      {children}
      {open && (
        <Tooltip
          id={tipId}
          text={text}
          keys={keys}
          wide={wide}
          className={open === "now" ? "now" : undefined}
        />
      )}
    </span>
  );
}
