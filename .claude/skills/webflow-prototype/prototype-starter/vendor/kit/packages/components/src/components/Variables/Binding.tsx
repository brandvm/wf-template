import { useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { cx } from "../../lib/cx";
import type { IconName } from "../../icons";
import { Field } from "../Field/Field";
import { Icon } from "../Icon/Icon";
import { IconButton } from "../IconButton/IconButton";
import { Menu, MenuItem, MenuLabel } from "../Overlays/Overlays";
import { Popover } from "../Shell/Shell";
import { Swatch } from "../Inspector/Inspector";

/** Something a value can be bound to: a variable, a content-collection field, or a page field. */
export interface BindSource {
  id: string;
  /** "text/primary", "post.title", "page.slug". */
  label: string;
  kind: "variable" | "content" | "page";
  /** What it holds, to offer only sources that fit. "any" fits everything. */
  type: "string" | "number" | "boolean" | "color" | "any";
  /** Its current value, shown beside it. */
  preview?: string;
}

const KINDS: Record<BindSource["kind"], { title: string; icon: IconName }> = {
  variable: { title: "Variables", icon: "variable" },
  content: { title: "Content fields", icon: "database" },
  page: { title: "Page fields", icon: "file-text" },
};

export interface BindableFieldProps {
  /** What the field sets, for names read aloud: "heading". */
  label: string;
  /** The type of value the field takes. Only sources of this type (or "any") are offered. */
  type: BindSource["type"];
  /** The bound source's id, or null. */
  bound: string | null;
  onBind: (id: string | null) => void;
  sources: readonly BindSource[];
  /** The field's own control, shown while nothing is bound. */
  children: ReactNode;
}

/* ---------- The parts every bindable field shares ---------- */
// BindableField is built from these, and so is VariableField: the dot at the field's end, the purple chip shown in
// the control's place while bound, and the picker of sources. Internal: use BindableField or VariableField.

/** The dot at a bindable field's end. Hidden until the field is hovered or focused; solid purple while bound. */
export function BindDot({
  label,
  title,
  open,
  onClick,
  static: still = false,
}: {
  label?: string;
  title?: string;
  open?: boolean;
  onClick?: () => void;
  /** Only the solid purple dot, as a marker beside a variable in a list: not a button. */
  static?: boolean;
}) {
  if (still)
    return (
      <span className="w-bind-dot static" aria-hidden="true">
        <i />
      </span>
    );
  return (
    // eslint-disable-next-line no-restricted-syntax -- the bind dot is this library part's own root
    <button
      data-w-part="bind-dot"
      type="button"
      className="w-bind-dot"
      aria-label={label}
      title={title}
      aria-expanded={open}
      onClick={onClick}
    >
      <i />
    </button>
  );
}

/** The purple chip in a bound field's control: what it is bound to and its current value. */
export function BoundChip({
  leading,
  name,
  value,
  label,
  title,
  onClick,
}: {
  leading?: ReactNode;
  name: string;
  value?: string;
  label: string;
  title?: string;
  onClick: () => void;
}) {
  return (
    // eslint-disable-next-line no-restricted-syntax -- the bound chip is this library part's own root
    <button
      type="button"
      data-w-part="bound-chip"
      className="w-varchip"
      title={title}
      aria-label={label}
      onClick={onClick}
    >
      {leading}
      <span className="nm">{name}</span>
      {value && <span className="val">{value}</span>}
    </button>
  );
}

/** One source in the picker. */
export interface BindChoice {
  id: string;
  label: string;
  /** Before the label: the kind's icon, a colour swatch. */
  leading?: ReactNode;
  icon?: IconName;
  /** Its current value, quietly on the right. */
  note?: string;
  /** Hidden from suggestions: the eye shows it again. Only with `onToggleHidden`. */
  hidden?: boolean;
}

export interface BindPickerProps {
  /** The field the picker hangs from. */
  anchor: RefObject<HTMLElement | null>;
  /** The popover's name: "Bind heading", "Variables for Gap". */
  label: string;
  /** The search field's name and placeholder. */
  searchLabel: string;
  placeholder: string;
  query: string;
  onQueryChange: (query: string) => void;
  /** The sources, in groups; a group with no title has no heading. */
  groups: readonly { title: string; items: readonly BindChoice[] }[];
  /** The bound source's id. */
  current?: string | null;
  /** Said when nothing fits. */
  empty: string;
  /** Shown while bound: the detach item's label and its note. */
  detach?: { label: string; note?: string };
  /** A source was chosen, or null for detach. */
  onPick: (id: string | null) => void;
  onClose: () => void;
  /** The source under the pointer or the keyboard focus, to preview it live; null when none is. */
  onHover?: (id: string | null) => void;
  /** Hides a source from suggestions, or shows it again: an eye at the end of each row. */
  onToggleHidden?: (id: string) => void;
}

/**
 * The sources a field can be bound to: a search field over a Menu of them in groups, the bound one checked, and
 * Detach at the end. The search field's Down and Up arrows go into the menu; inside it, only the Menu moves.
 */
export function BindPicker({
  anchor,
  label,
  searchLabel,
  placeholder,
  query,
  onQueryChange,
  groups,
  current,
  empty,
  detach,
  onPick,
  onClose,
  onHover,
  onToggleHidden,
}: BindPickerProps) {
  const list = useRef<HTMLDivElement>(null);
  const shown = groups.filter((g) => g.items.length > 0);
  const intoMenu = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = [...(list.current?.querySelectorAll<HTMLElement>(".w-mi") ?? [])];
    e.preventDefault();
    (e.key === "ArrowDown" ? items[0] : items[items.length - 1])?.focus();
  };
  return (
    <Popover anchor={anchor} label={label} align="end" onClose={onClose}>
      <div className="w-varpick">
        <Field
          icon="search"
          aria-label={searchLabel}
          placeholder={placeholder}
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={intoMenu}
        />
        <div ref={list} className="list" onPointerLeave={() => onHover?.(null)}>
          <Menu flat label={label} onSelect={(id) => onPick(id === DETACH ? null : id)}>
            {shown.map((g) => (
              <div key={g.title || "none"} role="group" aria-label={g.title || undefined}>
                {g.title && <MenuLabel>{g.title}</MenuLabel>}
                {g.items.map((c) => (
                  <div
                    key={c.id}
                    className={cx("row", c.hidden && "hidden")}
                    onPointerEnter={() => onHover?.(c.id)}
                    onFocus={() => onHover?.(c.id)}
                  >
                    <MenuItem
                      id={c.id}
                      label={c.label}
                      icon={c.icon}
                      leading={c.leading}
                      note={c.note}
                      checked={c.id === current}
                    />
                    {onToggleHidden && (
                      <IconButton
                        icon={c.hidden ? "eye-off" : "eye"}
                        size="xs"
                        {...(c.hidden ? {} : { reveal: "hover" as const })}
                        label={
                          c.hidden ? `Show ${c.label} in suggestions` : `Hide ${c.label} from suggestions`
                        }
                        title={c.hidden ? "Show in suggestions" : "Hide from suggestions"}
                        onClick={() => onToggleHidden(c.id)}
                      />
                    )}
                  </div>
                ))}
              </div>
            ))}
            {shown.length === 0 && <div className="none">{empty}</div>}
            {detach && (
              <>
                <hr />
                <MenuItem id={DETACH} icon="unlink" label={detach.label} note={detach.note} />
              </>
            )}
          </Menu>
        </div>
      </div>
    </Popover>
  );
}

/** The detach item's id: never a source's. */
const DETACH = "\u0000detach";

/**
 * Wraps any control so it can be bound, the same way as a variable field: a dot at the end that opens the
 * sources that fit, grouped as variables, content fields and page fields. Bound, the control gives way to a
 * purple chip with the source's name and current value.
 */
export function BindableField({ label, type, bound, onBind, sources, children }: BindableFieldProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const field = useRef<HTMLDivElement>(null);
  const source = sources.find((s) => s.id === bound);
  const q = query.trim().toLowerCase();
  const fits = sources.filter(
    (s) =>
      (s.type === type || s.type === "any" || type === "any") && (!q || s.label.toLowerCase().includes(q)),
  );
  const pick = (id: string | null) => {
    onBind(id);
    setOpen(false);
    setQuery("");
  };
  return (
    <div ref={field} className={cx("w-bindable", source && "bound")}>
      <div className="slot">
        {source ? (
          <BoundChip
            leading={
              source.type === "color" && source.preview ? (
                <Swatch color={source.preview} />
              ) : (
                <Icon name={KINDS[source.kind].icon} size={12} />
              )
            }
            name={source.label}
            value={source.preview}
            label={`${label}: bound to ${source.label}${source.preview ? `, ${source.preview}` : ""}. Change or detach`}
            onClick={() => setOpen(true)}
          />
        ) : (
          children
        )}
      </div>
      <BindDot
        label={source ? `${label} is bound to ${source.label}. Change or detach` : `Bind ${label}`}
        title={source ? "Change or detach" : "Bind to a variable or field"}
        open={open}
        onClick={() => setOpen(!open)}
      />
      {open && (
        <BindPicker
          anchor={field}
          label={`Bind ${label}`}
          searchLabel="Find a source"
          placeholder="Find a variable or field"
          query={query}
          onQueryChange={setQuery}
          groups={(Object.keys(KINDS) as BindSource["kind"][]).map((kind) => ({
            title: KINDS[kind].title,
            items: fits
              .filter((s) => s.kind === kind)
              .map((s) =>
                s.type === "color" && s.preview
                  ? { id: s.id, label: s.label, leading: <Swatch color={s.preview} />, note: s.preview }
                  : { id: s.id, label: s.label, icon: KINDS[kind].icon, note: s.preview },
              ),
          }))}
          current={bound}
          empty="Nothing of this type to bind to"
          detach={source ? { label: "Detach" } : undefined}
          onPick={pick}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
