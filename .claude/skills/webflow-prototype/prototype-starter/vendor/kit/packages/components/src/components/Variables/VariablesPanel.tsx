import { useCallback, useMemo, useRef, useState, type CSSProperties } from "react";
import { cx } from "../../lib/cx";
import type { IconName } from "../../icons";
import { Button } from "../Button/Button";
import { Checkbox } from "../Checkbox/Checkbox";
import { Field } from "../Field/Field";
import { Icon } from "../Icon/Icon";
import { Disclosure } from "../Disclosure/Disclosure";
import { InlineRename } from "../InlineRename/InlineRename";
import { Dialog, Menu, MenuItem } from "../Overlays/Overlays";
import { Segmented } from "../Segmented/Segmented";
import { Modal } from "../Shell/Shell";
import { VariableField, type Variable, type VariableType } from "./VariableField";
import {
  checkVariableName,
  cssName,
  groupOf,
  resolveValue,
  variableOps,
  type Collection,
  type VariableDef,
} from "./variableOps";

const TYPES: readonly { type: VariableType; label: string; icon: IconName }[] = [
  { type: "color", label: "Colour", icon: "palette" },
  { type: "size", label: "Size", icon: "ruler" },
  { type: "number", label: "Number", icon: "hash" },
  { type: "percentage", label: "Percentage", icon: "percent" },
  { type: "font", label: "Font family", icon: "type" },
];
const typeIcon = (t: VariableType) => TYPES.find((x) => x.type === t)?.icon ?? "variable";

export interface VariablesPanelProps {
  /** The collections the project has. */
  collections: readonly Collection[];
  /** Called with a collection after any change: new, rename, value, alias, reorder, delete. */
  onChange: (collection: Collection) => void;
  /** The collection shown at first. */
  defaultCollection?: string;
}

/**
 * Every variable in a collection, one column per mode. New variables ask for their type first. Rename with a
 * double-click or F2; edit a value in place; bind a mode to another variable with the dot. Select rows to
 * delete them: the panel says where they are used before anything goes. Alt+arrows reorder within a group.
 */
export function VariablesPanel({ collections, onChange, defaultCollection }: VariablesPanelProps) {
  const [collectionId, setCollectionId] = useState(defaultCollection ?? collections[0]?.id ?? "");
  const collection = collections.find((c) => c.id === collectionId) ?? collections[0];
  const [query, setQuery] = useState("");
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [typeMenu, setTypeMenu] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const newButton = useRef<HTMLButtonElement>(null);
  const closeTypeMenu = useCallback(() => setTypeMenu(false), []);

  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () => (collection?.variables ?? []).filter((v) => !q || v.name.toLowerCase().includes(q)),
    [collection, q],
  );
  const groups = useMemo(() => [...new Set(shown.map((v) => groupOf(v.name)))], [shown]);

  if (!collection) return null;
  const modes = collection.modes;
  const change = (next: Collection) => onChange(next);
  // Every other variable, with its value in a mode, for the alias picker.
  const others = (self: VariableDef, mode: string): Variable[] =>
    collection.variables
      .filter((v) => v.id !== self.id)
      .map((v) => ({
        name: v.name,
        type: v.type,
        value: resolveValue(collection, v, mode),
        group: groupOf(v.name) || undefined,
      }));

  const startRename = (v: VariableDef) => {
    setRenaming(v.id);
    setDraft(v.name);
  };
  const renameError = renaming ? checkVariableName(collection, draft, renaming) : null;
  const commitRename = () => {
    if (renaming && !renameError) change(variableOps.rename(collection, renaming, draft));
    setRenaming(null);
  };
  const toggleChecked = (id: string, on: boolean) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const selected = collection.variables.filter((v) => checked.has(v.id));
  const usedIn = selected.reduce((n, v) => n + (v.usage ?? 0), 0);

  const columns = `28px minmax(170px, 1.2fr) repeat(${modes.length}, minmax(150px, 1fr)) 56px`;
  return (
    <div className="w-vars">
      <div className="w-vars-head">
        {collections.length > 1 && (
          <Segmented
            label="Collection"
            value={collection.id}
            onValueChange={(id) => {
              setCollectionId(id);
              setChecked(new Set());
            }}
            options={collections.map((c) => ({ value: c.id, label: c.name, count: c.variables.length }))}
          />
        )}
        <span className="sp" />
        <div style={{ width: 200 }}>
          <Field
            icon="search"
            placeholder="Find a variable"
            aria-label="Find a variable"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Button
          ref={newButton}
          variant="primary"
          icon="plus"
          aria-haspopup="menu"
          aria-expanded={typeMenu}
          onClick={() => setTypeMenu(!typeMenu)}
        >
          New variable
        </Button>
        {typeMenu && (
          <Menu anchor={newButton} onClose={closeTypeMenu} label="Variable type">
            {TYPES.map((t) => (
              <MenuItem
                key={t.type}
                id={t.type}
                icon={t.icon}
                label={t.label}
                onSelect={() => {
                  const next = variableOps.create(collection, t.type, "");
                  const made = next.variables[next.variables.length - 1];
                  change(next);
                  if (made) startRename(made);
                }}
              />
            ))}
          </Menu>
        )}
      </div>

      {selected.length > 0 && (
        <div className="w-vars-bulk" role="status">
          <span>
            {selected.length} selected{usedIn > 0 && `, used in ${usedIn} places`}
          </span>
          <span className="sp" />
          <Button size="sm" variant="ghost" onClick={() => setChecked(new Set())}>
            Clear
          </Button>
          <Button size="sm" variant="danger" icon="trash-2" onClick={() => setConfirming(true)}>
            Delete
          </Button>
        </div>
      )}

      <div
        className="w-vars-table"
        role="grid"
        aria-label={`${collection.name} variables`}
        style={{ "--cols": columns } as CSSProperties}
      >
        <div className="w-vars-row head" role="row">
          <span role="columnheader" aria-label="Select" />
          <span role="columnheader">Name</span>
          {modes.map((m) => (
            <span key={m} role="columnheader">
              {m}
            </span>
          ))}
          <span role="columnheader" className="r">
            Used
          </span>
        </div>
        {groups.map((g) => {
          const isClosed = closed.has(g);
          const rows = shown.filter((v) => groupOf(v.name) === g);
          const rowEls = rows.map((v) => (
            // Alt+arrows reorder the row; the cells inside are its controls.
            // eslint-disable-next-line jsx-a11y/interactive-supports-focus
            <div
              key={v.id}
              role="row"
              className={cx("w-vars-row", checked.has(v.id) && "on")}
              onKeyDown={(e) => {
                if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
                  e.preventDefault();
                  change(variableOps.nudge(collection, v.id, e.key === "ArrowUp" ? -1 : 1));
                }
              }}
            >
              <span role="gridcell">
                <Checkbox
                  label={`Select ${v.name}`}
                  checked={checked.has(v.id)}
                  onCheckedChange={(on) => toggleChecked(v.id, on)}
                />
              </span>
              <span role="gridcell" className="nm">
                <Icon name={typeIcon(v.type)} size={14} />
                {renaming === v.id ? (
                  <InlineRename
                    label={`Rename ${v.name}`}
                    defaultValue={v.name}
                    value={draft}
                    onValueChange={setDraft}
                    validate={() => renameError}
                    onCommit={commitRename}
                    onCancel={() => setRenaming(null)}
                  />
                ) : (
                  // eslint-disable-next-line no-restricted-syntax -- the name in a grid cell, which double-click or F2 renames in place; the row is a grid row, not a List, and the name is its own focus stop
                  <button
                    type="button"
                    data-w-part="var-name"
                    className="name"
                    title={`${cssName(v.name)}. Double-click or F2 to rename`}
                    onDoubleClick={() => startRename(v)}
                    onKeyDown={(e) => {
                      if (e.key === "F2" || e.key === "Enter") {
                        e.preventDefault();
                        startRename(v);
                      }
                    }}
                  >
                    <span className="tx">{g ? v.name.slice(g.length + 1) : v.name}</span>
                  </button>
                )}
              </span>
              {modes.map((m) => (
                <span key={m} role="gridcell">
                  <VariableField
                    label={`${v.name} in ${m}`}
                    type={v.type}
                    value={v.values[m] ?? v.values[modes[0] ?? m] ?? ""}
                    bound={v.aliases?.[m] ?? null}
                    variables={others(v, m)}
                    onValueChange={(value) => change(variableOps.setValue(collection, v.id, m, value))}
                    onBind={(target) => change(variableOps.setAlias(collection, v.id, m, target))}
                  />
                </span>
              ))}
              <span
                role="gridcell"
                className="r use"
                title={v.usage === undefined ? "Not counted yet" : undefined}
              >
                {v.usage ?? ""}
              </span>
            </div>
          ));
          if (!g)
            return (
              <div key="ungrouped" role="rowgroup">
                {rowEls}
              </div>
            );
          return (
            <Disclosure
              key={g}
              role="rowgroup"
              headRole="row"
              className="w-vars-group"
              open={!isClosed}
              onOpenChange={(open) =>
                setClosed((prev) => {
                  const next = new Set(prev);
                  if (open) next.delete(g);
                  else next.add(g);
                  return next;
                })
              }
              summary={
                <>
                  <span className="tx">{g}</span>
                  <span className="n">{rows.length}</span>
                </>
              }
            >
              {rowEls}
            </Disclosure>
          );
        })}
        {shown.length === 0 && (
          <div className="w-vars-none" role="row">
            <span role="gridcell">
              {q ? `No variable is called “${query.trim()}”` : "No variables yet. Add one with New variable."}
            </span>
          </div>
        )}
      </div>

      {confirming && (
        <Modal onClose={() => setConfirming(false)}>
          <Dialog
            title={
              selected.length === 1 ? `Delete ${selected[0]?.name}?` : `Delete ${selected.length} variables?`
            }
            text={
              usedIn > 0
                ? `They are used in ${usedIn} places. Those places keep the values they show now, written out in place of the variable.`
                : "Nothing uses them."
            }
            onClose={() => setConfirming(false)}
            actions={
              <>
                <Button variant="ghost" onClick={() => setConfirming(false)}>
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    change(variableOps.remove(collection, [...checked]));
                    setChecked(new Set());
                    setConfirming(false);
                  }}
                >
                  Delete
                </Button>
              </>
            }
          />
        </Modal>
      )}
    </div>
  );
}
