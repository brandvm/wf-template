import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { cx } from "../../lib/cx";
import { useControllable } from "../../lib/useControllable";
import { Field } from "../Field/Field";
import { Icon } from "../Icon/Icon";
import { List } from "../List/List";
import { ClassChip } from "../Chips/Chips";
import { IconButton } from "../IconButton/IconButton";
import { InlineRename } from "../InlineRename/InlineRename";
import { EmptyState } from "../Layout/Layout";
import { Tag } from "../Status/Status";
import { Switch } from "../Switch/Switch";
import { count } from "./format";
import type { ClassUse, SiteClass } from "./types";

/** A class's key: "button" for a base, "button.is-primary" for a combo on it. */
export const classKey = (base: string, combo?: string) => (combo ? `${base}.${combo}` : base);

/** Why a class name can't be used, or null. `taken` is the other names at the same level. */
export function checkClassName(name: string, taken: readonly string[]): string | null {
  const n = name.trim();
  if (!n) return "Give the class a name.";
  if (!/^[A-Za-z_-]/.test(n)) return "Start with a letter.";
  if (!/^[A-Za-z0-9_-]+$/.test(n)) return "Use letters, numbers, hyphens and underscores.";
  if (taken.some((t) => t.toLowerCase() === n.toLowerCase())) return `There's already a class called ${n}.`;
  return null;
}

interface Item {
  key: string;
  name: string;
  count: number;
  base: string;
  combo: boolean;
  /** For a base: whether it has combos showing. */
  parent: boolean;
  siblings: readonly string[];
}

export interface ClassesPanelProps {
  /** The site's classes, combos nested under their base. */
  classes: readonly SiteClass[];
  /** The selected class's key: "button" or "button.is-primary". Pass this to control it from outside. */
  selected?: string | null;
  /** The class selected at first when the panel manages itself. */
  defaultSelected?: string | null;
  onSelectedChange?: (key: string | null) => void;
  /** Where a class is used, for the selected one. */
  usesOf?: (key: string) => readonly ClassUse[];
  /** Goes to an element that uses the class. */
  onShowUse?: (use: ClassUse) => void;
  /** Renames a class. Turns on renaming in place (F2, double-click or the pencil). */
  onRename?: (key: string, name: string) => void;
}

/**
 * The site's classes and how often each is used, with combo classes under their base. Search, show or hide
 * unused classes, rename in place, and select one to list the elements that use it.
 */
export function ClassesPanel({
  classes,
  selected,
  defaultSelected = null,
  onSelectedChange,
  usesOf,
  onShowUse,
  onRename,
}: ClassesPanelProps) {
  const [sel, setSel] = useControllable(selected, defaultSelected, onSelectedChange);
  const [query, setQuery] = useState("");
  const [showUnused, setShowUnused] = useState(false);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [active, setActive] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const tree = useRef<HTMLUListElement>(null);
  const focusNext = useRef<string | null>(null);

  const totals = useMemo(() => {
    let all = 0;
    let unused = 0;
    for (const c of classes)
      for (const x of [c, ...(c.combos ?? [])]) {
        all++;
        if (x.count === 0) unused++;
      }
    return { all, unused };
  }, [classes]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const bases = classes.map((c) => c.name);
    const out: Item[] = [];
    for (const c of classes) {
      const baseHit = !q || c.name.toLowerCase().includes(q);
      const combos = (c.combos ?? []).filter(
        (x) => (showUnused || x.count > 0) && (baseHit || x.name.toLowerCase().includes(q)),
      );
      if (!baseHit && combos.length === 0) continue;
      if (!showUnused && c.count === 0 && combos.length === 0) continue;
      out.push({
        key: c.name,
        name: c.name,
        count: c.count,
        base: c.name,
        combo: false,
        parent: combos.length > 0,
        siblings: bases.filter((b) => b !== c.name),
      });
      if (collapsed.has(c.name) && !q) continue;
      const comboNames = (c.combos ?? []).map((x) => x.name);
      for (const x of combos)
        out.push({
          key: classKey(c.name, x.name),
          name: x.name,
          count: x.count,
          base: c.name,
          combo: true,
          parent: false,
          siblings: comboNames.filter((n) => n !== x.name),
        });
    }
    return out;
  }, [classes, query, showUnused, collapsed]);

  // The one Tab stop in the tree: the active item if it is showing, else the selected one, else the first.
  const tabKey =
    items.find((i) => i.key === active)?.key ??
    items.find((i) => i.key === sel)?.key ??
    items[0]?.key ??
    null;

  useEffect(() => {
    const key = focusNext.current;
    if (!key) return;
    focusNext.current = null;
    tree.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)?.focus();
  });

  const moveTo = (key: string | undefined) => {
    if (!key) return;
    setActive(key);
    focusNext.current = key;
  };
  const toggle = (base: string, open?: boolean) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      const isOpen = !prev.has(base);
      if (open ?? !isOpen) next.delete(base);
      else next.add(base);
      return next;
    });

  const onKeyDown = (e: KeyboardEvent<HTMLLIElement>, item: Item) => {
    if (renaming) return;
    const i = items.findIndex((x) => x.key === item.key);
    const isOpen = item.parent && !collapsed.has(item.base);
    let handled = true;
    switch (e.key) {
      case "ArrowDown":
        moveTo(items[i + 1]?.key);
        break;
      case "ArrowUp":
        moveTo(items[i - 1]?.key);
        break;
      case "Home":
        moveTo(items[0]?.key);
        break;
      case "End":
        moveTo(items[items.length - 1]?.key);
        break;
      case "ArrowRight":
        if (item.parent && !isOpen) toggle(item.base, true);
        else if (isOpen) moveTo(items[i + 1]?.key);
        break;
      case "ArrowLeft":
        if (item.combo) moveTo(item.base);
        else if (isOpen) toggle(item.base, false);
        break;
      case "Enter":
      case " ":
        setSel(item.key);
        break;
      case "F2":
        if (onRename) setRenaming(item.key);
        break;
      default:
        handled = false;
    }
    if (handled) e.preventDefault();
  };

  const commitRename = (item: Item, name: string) => {
    const next = name.trim();
    setRenaming(null);
    if (!onRename || next === item.name || checkClassName(next, item.siblings)) {
      focusNext.current = item.key;
      return;
    }
    const newKey = item.combo ? classKey(item.base, next) : next;
    onRename(item.key, next);
    if (sel === item.key) setSel(newKey);
    else if (!item.combo && sel?.startsWith(`${item.key}.`))
      setSel(classKey(next, sel.slice(item.key.length + 1)));
    setActive(newKey);
    focusNext.current = newKey;
  };

  const selectedItem = sel ? items.find((i) => i.key === sel) : undefined;
  const uses = sel && usesOf ? usesOf(sel) : null;

  return (
    <div className="w-wf-classes">
      <div className="w-wf-classes-head">
        <Field
          icon="search"
          placeholder="Find a class"
          aria-label="Find a class"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && query) {
              e.stopPropagation();
              setQuery("");
            }
          }}
        />
        <div className="row">
          <span className="w-wf-switch">
            <Switch label="Show unused" checked={showUnused} onCheckedChange={setShowUnused} />
            <span aria-hidden="true">Show unused{totals.unused ? ` (${totals.unused})` : ""}</span>
          </span>
          <span className="sp" />
          <span className="w-t-muted">{count(totals.all, "class", "classes")}</span>
          {onRename && (
            <IconButton
              icon="pencil"
              size="sm"
              label={selectedItem ? `Rename ${selectedItem.name}` : "Rename the selected class"}
              disabled={!selectedItem}
              onClick={() => selectedItem && setRenaming(selectedItem.key)}
            />
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState title={query ? "No classes match" : "No classes in use"}>
          {query
            ? `Nothing is called “${query.trim()}”.`
            : totals.unused
              ? "Turn on Show unused to see the classes no element uses."
              : "Classes appear here once elements use them."}
        </EmptyState>
      ) : (
        <ul ref={tree} className="w-wf-ctree" role="tree" aria-label="Classes">
          {items.map((item) => {
            const on = sel === item.key;
            const open = item.parent && (!collapsed.has(item.base) || !!query.trim());
            return (
              <li
                key={item.key}
                data-key={item.key}
                role="treeitem"
                aria-level={item.combo ? 2 : 1}
                aria-selected={on}
                aria-expanded={item.parent ? open : undefined}
                aria-label={`${item.name}${item.combo ? `, combo on ${item.base}` : ""}, ${item.count ? count(item.count, "use") : "unused"}`}
                tabIndex={item.key === tabKey ? 0 : -1}
                className={cx("w-wf-crow", item.combo && "combo", on && "on", item.count === 0 && "unused")}
                onClick={() => {
                  setActive(item.key);
                  setSel(item.key);
                }}
                onDoubleClick={() => onRename && setRenaming(item.key)}
                onFocus={(e) => e.target === e.currentTarget && setActive(item.key)}
                onKeyDown={(e) => e.target === e.currentTarget && onKeyDown(e, item)}
              >
                {/* The keyboard opens and closes a base with the arrow keys on the item itself. */}
                <span
                  className="tw"
                  aria-hidden="true"
                  onClick={(e) => {
                    if (!item.parent) return;
                    e.stopPropagation();
                    toggle(item.base);
                  }}
                >
                  {item.parent && <Icon name={open ? "chevron-down" : "chevron-right"} size={12} />}
                </span>
                {renaming === item.key ? (
                  <InlineRename
                    className="w-wf-rename"
                    label={`New name for ${item.name}`}
                    defaultValue={item.name}
                    transform={(typed) => typed.replace(/\s+/g, "-")}
                    validate={(name) =>
                      name.trim() === item.name ? null : checkClassName(name, item.siblings)
                    }
                    onCommit={(name) => commitRename(item, name)}
                    onCancel={() => commitRename(item, item.name)}
                  />
                ) : (
                  <ClassChip combo={item.combo}>{item.name}</ClassChip>
                )}
                <span className="sp" />
                {item.count ? <span className="n">{item.count}</span> : <Tag>Unused</Tag>}
              </li>
            );
          })}
        </ul>
      )}

      {sel && uses && (
        <section className="w-wf-uses" aria-label={`Where ${sel.replace(".", " ")} is used`}>
          <div className="hd">
            <span className="w-t-label">
              {uses.length ? `Used on ${count(uses.length, "element")}` : "Not used"}
            </span>
          </div>
          {uses.length > 0 && (
            <List
              as="list"
              label={`Elements using ${sel.replace(".", " ")}`}
              items={uses.map((u) => ({
                id: u.id,
                name: u.element,
                hint: u.page,
                trailing: <Icon name="chevron-right" size={12} />,
              }))}
              onActivate={(id) => {
                const use = uses.find((u) => u.id === id);
                if (use) onShowUse?.(use);
              }}
            />
          )}
        </section>
      )}
    </div>
  );
}
