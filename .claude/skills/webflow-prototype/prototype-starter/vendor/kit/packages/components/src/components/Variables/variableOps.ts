// Variables as data, and the pure changes made to them. The panel calls these; an app can call them too, for
// undo and to turn a change into edits of the project's files.
import type { VariableType } from "./VariableField";

export interface VariableDef {
  id: string;
  /** "brand/blue". The part before the last slash is its group. */
  name: string;
  type: VariableType;
  /** The value in each mode, by mode name. A mode with no value falls back to the first mode. */
  values: Readonly<Record<string, string>>;
  /** Modes where the value is another variable instead: mode name → that variable's name. */
  aliases?: Readonly<Record<string, string>>;
  /** How many places use it, when the app knows. */
  usage?: number;
}

export interface Collection {
  id: string;
  name: string;
  /** The first is the base mode. */
  modes: readonly string[];
  variables: readonly VariableDef[];
}

/** The group of a variable: "brand/blue" is in "brand"; "blue" has none. */
export const groupOf = (name: string) => (name.includes("/") ? name.slice(0, name.lastIndexOf("/")) : "");
/** The CSS custom property a variable becomes: "brand/blue" → "--brand-blue". */
export const cssName = (name: string) =>
  `--${name
    .trim()
    .replace(/[/\s]+/g, "-")
    .toLowerCase()}`;

/** Why a name can't be used, or null. Names become custom properties, so they keep to letters, digits, - _ and /. */
export function checkVariableName(collection: Collection, name: string, except?: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return "Give it a name";
  if (!/^[a-zA-Z][\w-]*(\/[\w-]+)*$/.test(trimmed))
    return "Use letters, digits, - and _, with / between groups";
  const taken = collection.variables.some((v) => v.id !== except && cssName(v.name) === cssName(trimmed));
  return taken ? `${cssName(trimmed)} already exists` : null;
}

/** The value a variable shows in a mode, following aliases (and stopping on a loop). */
export function resolveValue(
  collection: Collection,
  variable: VariableDef,
  mode: string,
  seen = new Set<string>(),
): string {
  const base = collection.modes[0] ?? mode;
  const alias = variable.aliases?.[mode];
  if (alias) {
    const target = collection.variables.find((v) => v.name === alias);
    if (target && !seen.has(target.id)) return resolveValue(collection, target, mode, seen.add(variable.id));
    return "";
  }
  return variable.values[mode] ?? variable.values[base] ?? "";
}

const DEFAULTS: Record<VariableType, string> = {
  color: "#007AFF",
  size: "16px",
  number: "1",
  percentage: "100%",
  font: "Inter, system-ui, sans-serif",
  other: "auto",
};

const map = (c: Collection, id: string, change: (v: VariableDef) => VariableDef): Collection => ({
  ...c,
  variables: c.variables.map((v) => (v.id === id ? change(v) : v)),
});

export const variableOps = {
  /** Adds a variable of a type with a free name like "color-2", in a group if given. */
  create(c: Collection, type: VariableType, group = "", id = `var-${Date.now().toString(36)}`): Collection {
    let n = 1;
    let name = group ? `${group}/${type}` : type;
    while (checkVariableName(c, name)) name = `${group ? `${group}/` : ""}${type}-${++n}`;
    const base = c.modes[0] ?? "Base";
    return { ...c, variables: [...c.variables, { id, name, type, values: { [base]: DEFAULTS[type] } }] };
  },
  rename: (c: Collection, id: string, name: string) => map(c, id, (v) => ({ ...v, name: name.trim() })),
  /** Sets a mode's own value, removing an alias there. */
  setValue: (c: Collection, id: string, mode: string, value: string) =>
    map(c, id, (v) => {
      const aliases = Object.fromEntries(Object.entries(v.aliases ?? {}).filter(([m]) => m !== mode));
      return { ...v, values: { ...v.values, [mode]: value }, aliases };
    }),
  /** Points a mode at another variable, or detaches it (keeping the value it showed). */
  setAlias(c: Collection, id: string, mode: string, target: string | null): Collection {
    const v = c.variables.find((x) => x.id === id);
    if (!v) return c;
    if (target === null) return variableOps.setValue(c, id, mode, resolveValue(c, v, mode));
    // Refuse an alias that would loop back to this variable.
    const reaches = (name: string, seen = new Set<string>()): boolean => {
      if (name === v.name) return true;
      const t = c.variables.find((x) => x.name === name);
      if (!t || seen.has(t.id)) return false;
      seen.add(t.id);
      return Object.values(t.aliases ?? {}).some((a) => reaches(a, seen));
    };
    if (reaches(target)) return c;
    return map(c, id, (x) => ({ ...x, aliases: { ...x.aliases, [mode]: target } }));
  },
  remove: (c: Collection, ids: readonly string[]) => ({
    ...c,
    variables: c.variables.filter((v) => !ids.includes(v.id)),
  }),
  /** Moves a variable up or down within its group. */
  nudge(c: Collection, id: string, by: -1 | 1): Collection {
    const list = [...c.variables];
    const i = list.findIndex((v) => v.id === id);
    const v = list[i];
    if (!v) return c;
    let j = i + by;
    while (j >= 0 && j < list.length && groupOf((list[j] as VariableDef).name) !== groupOf(v.name)) j += by;
    if (j < 0 || j >= list.length) return c;
    [list[i], list[j]] = [list[j] as VariableDef, v];
    return { ...c, variables: list };
  },
  addMode: (c: Collection, mode: string) =>
    c.modes.includes(mode) ? c : { ...c, modes: [...c.modes, mode] },
};
