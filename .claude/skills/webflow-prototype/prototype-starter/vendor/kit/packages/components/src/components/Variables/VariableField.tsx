import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../../lib/cx";
import { ColorPicker } from "../Controls/ColorPicker";
import { ValueEditor } from "../Controls/ValueEditor";
import { IconButton } from "../IconButton/IconButton";
import { Popover } from "../Shell/Shell";
import { Swatch } from "../Inspector/Inspector";
import { BindDot, BindPicker, BoundChip, type BindChoice } from "./Binding";

export type VariableType = "color" | "size" | "number" | "percentage" | "font" | "other";

export interface Variable {
  /** As written in CSS, without the dashes: "brand/blue" becomes --brand-blue. */
  name: string;
  type: VariableType;
  /** Its value in the current mode: "#007AFF", "24px", "Inter". */
  value: string;
  /** A group, shown as a heading in the picker: "Brand". */
  group?: string;
}

export interface VariableFieldProps {
  /** What the field sets: "Text colour", "Gap". */
  label: string;
  type: VariableType;
  /** The value when nothing is bound. */
  value: string;
  onValueChange?: (value: string) => void;
  /** The bound variable's name, or null. */
  bound: string | null;
  onBind?: (name: string | null) => void;
  variables: readonly Variable[];
  /**
   * The variable types that fit the property, when more than `type` does: a width takes sizes and percentages.
   * Only variables that fit are offered.
   */
  accepts?: readonly VariableType[];
  /** Variables hidden from suggestions, by name. The bound one still shows; a search finds the rest. */
  hidden?: readonly string[];
  /** Hides a variable from suggestions or shows it again: an eye on each row of the picker. */
  onHiddenChange?: (name: string, hidden: boolean) => void;
  /** The variable under the pointer in the picker, to preview it live; null when the picker leaves or closes. */
  onPreview?: (name: string | null) => void;
  /** The input's text while it is empty: the computed value. */
  placeholder?: string;
  /** The input lost focus: a host that saves on commit saves here. */
  onBlur?: () => void;
  /** Keys in the input, after the field's own (Option+Return opens the bigger editor). */
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
}

/** The picker's groups: variables that fit, by group, hidden ones only when searched for, under "Hidden". */
export function variableGroups(
  variables: readonly Variable[],
  {
    fits,
    query,
    hidden = [],
    bound,
    leading,
  }: {
    fits: (v: Variable) => boolean;
    query: string;
    hidden?: readonly string[] | undefined;
    bound: string | null;
    leading: (v: Variable) => ReactNode;
  },
): { title: string; items: BindChoice[] }[] {
  const q = query.trim().toLowerCase();
  const matching = variables.filter((v) => fits(v) && (!q || v.name.toLowerCase().includes(q)));
  const isHidden = (v: Variable) => hidden.includes(v.name) && v.name !== bound;
  const shown = matching.filter((v) => !isHidden(v));
  const item = (v: Variable): BindChoice => ({
    id: v.name,
    label: v.name,
    note: v.value,
    leading: leading(v),
    hidden: isHidden(v),
  });
  const groups = [...new Set(shown.map((v) => v.group ?? ""))].map((g) => ({
    title: g,
    items: shown.filter((v) => (v.group ?? "") === g).map(item),
  }));
  const found = q ? matching.filter(isHidden) : [];
  return found.length ? [...groups, { title: "Hidden", items: found.map(item) }] : groups;
}

const isColor = (t: VariableType) => t === "color";

/**
 * A property field that holds either its own value or a variable, marked the way Webflow and Framer mark
 * it: a dot at the end of the field. The dot shows on hover; click it to pick a variable of the right type.
 * A bound field turns purple and its dot stays solid; click the field or the dot to change or detach it.
 * Detaching keeps the variable's value, so nothing jumps.
 */
export function VariableField({
  label,
  type,
  value,
  onValueChange,
  bound,
  onBind,
  variables,
  accepts,
  hidden,
  onHiddenChange,
  onPreview,
  placeholder,
  onBlur,
  onKeyDown,
}: VariableFieldProps) {
  const [open, setOpen] = useState(false);
  // The bigger editor for the value: the colour picker, or the value editor for sizes and numbers.
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  const field = useRef<HTMLDivElement>(null);
  const expandable = type === "size" || type === "number" || type === "percentage";
  const variable = variables.find((v) => v.name === bound);

  const groups = useMemo(() => {
    const types = accepts ?? [type];
    return variableGroups(variables, {
      fits: (v) => types.includes(v.type),
      query,
      hidden,
      bound,
      leading: (v) => (v.type === "color" ? <Swatch color={v.value} /> : <BindDot static />),
    });
  }, [variables, type, accepts, query, hidden, bound]);

  const close = () => {
    onPreview?.(null);
    setOpen(false);
  };
  const pick = (name: string | null) => {
    if (name === null && variable) onValueChange?.(variable.value);
    onBind?.(name);
    close();
    setQuery("");
    field.current?.querySelector<HTMLElement>(".w-bind-dot")?.focus();
  };
  return (
    <div ref={field} className={cx("w-varfield", variable && "bound")}>
      {variable ? (
        <BoundChip
          leading={isColor(type) ? <Swatch color={variable.value} /> : null}
          name={variable.name}
          value={variable.value}
          title={`${variable.name} = ${variable.value}`}
          label={`${label}: bound to ${variable.name}, ${variable.value}. Change or detach`}
          onClick={() => setOpen(true)}
        />
      ) : (
        <div className="raw">
          {isColor(type) && (
            <Swatch
              color={value}
              label={`Pick ${label}`}
              expanded={editing}
              onClick={() => setEditing(!editing)}
            />
          )}
          {/* eslint-disable-next-line no-restricted-syntax -- the value's own input inside the variable field's box, which also holds the bind dot and swaps to the bound chip; a Field here would draw a field inside a field */}
          <input
            aria-label={label}
            value={value}
            placeholder={placeholder}
            spellCheck={false}
            onChange={(e) => onValueChange?.(e.target.value)}
            onBlur={onBlur}
            onKeyDown={(e) => {
              // Option+Enter opens the bigger editor, for long values such as clamp().
              if (e.key === "Enter" && e.altKey && (expandable || isColor(type))) {
                e.preventDefault();
                setEditing(true);
                return;
              }
              onKeyDown?.(e);
            }}
          />
          {expandable && (
            <IconButton
              icon="maximize"
              size="xs"
              reveal="hover"
              label={`Edit ${label} in a bigger field`}
              title="Edit in a bigger field (Option+Return)"
              aria-expanded={editing}
              onClick={() => setEditing(!editing)}
            />
          )}
        </div>
      )}
      <BindDot
        label={
          variable ? `${label} is bound to ${variable.name}. Change or detach` : `Bind ${label} to a variable`
        }
        title={variable ? "Change or detach the variable" : "Bind to a variable"}
        open={open}
        onClick={() => (open ? close() : setOpen(true))}
      />
      {editing && !variable && (
        <Popover
          anchor={field}
          label={isColor(type) ? `Colour for ${label}` : `Edit ${label}`}
          align="end"
          onClose={() => setEditing(false)}
        >
          {isColor(type) ? (
            <ColorPicker
              label={label}
              value={value}
              onValueChange={onValueChange}
              swatches={[
                {
                  label: "Variables",
                  colors: variables
                    .filter((v) => v.type === "color")
                    .map((v) => ({ value: v.value, name: v.name })),
                },
              ]}
              onBindVariable={(name) => {
                onBind?.(name);
                setEditing(false);
              }}
            />
          ) : (
            <ValueEditor
              label={label}
              defaultValue={value}
              variables={variables.map((v) => ({ name: v.name, value: v.value, type: v.type }))}
              onApply={(next) => {
                onValueChange?.(next);
                setEditing(false);
              }}
              onCancel={() => setEditing(false)}
            />
          )}
        </Popover>
      )}
      {open && (
        <BindPicker
          anchor={field}
          label={`Variables for ${label}`}
          searchLabel="Find a variable"
          placeholder="Find a variable"
          query={query}
          onQueryChange={setQuery}
          groups={groups}
          current={bound}
          empty={`No ${type} variable matches`}
          detach={variable ? { label: "Detach variable", note: `keeps ${variable.value}` } : undefined}
          onPick={pick}
          onClose={close}
          {...(onPreview ? { onHover: onPreview } : {})}
          {...(onHiddenChange
            ? { onToggleHidden: (name: string) => onHiddenChange(name, !hidden?.includes(name)) }
            : {})}
        />
      )}
    </div>
  );
}
