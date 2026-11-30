import { useMemo, useRef, useState } from "react";
import { cx } from "../../lib/cx";
import { Select } from "../Select/Select";
import { BindDot, BindPicker, BoundChip } from "./Binding";
import { variableGroups, type Variable } from "./VariableField";

export interface KeywordFieldProps {
  /** What the field sets: "display", "Align items". */
  label: string;
  /** The keywords it offers: "block", "flex", "grid". */
  options: readonly string[];
  /** The keyword, or "" when none is set. */
  value: string;
  onValueChange?: (value: string) => void;
  /** The trigger's text while nothing is set: the computed value. */
  placeholder?: string;
  /** The bound variable's name, or null. */
  bound: string | null;
  onBind?: (name: string | null) => void;
  variables: readonly Variable[];
  /** Variables hidden from suggestions, by name. */
  hidden?: readonly string[];
  onHiddenChange?: (name: string, hidden: boolean) => void;
  /** The variable under the pointer in the picker, to preview it live; null when the picker leaves or closes. */
  onPreview?: (name: string | null) => void;
}

/**
 * A keyword control (display, align, justify, font-weight) that can also hold a variable, marked like every
 * variable field: a dot at the end, and a purple chip in the Select's place while bound. Only variables whose
 * value is one of the keywords are offered. Detaching keeps the variable's keyword, so nothing jumps.
 */
export function KeywordField({
  label,
  options,
  value,
  onValueChange,
  placeholder,
  bound,
  onBind,
  variables,
  hidden,
  onHiddenChange,
  onPreview,
}: KeywordFieldProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const field = useRef<HTMLDivElement>(null);
  const variable = variables.find((v) => v.name === bound);
  const groups = useMemo(
    () =>
      variableGroups(variables, {
        fits: (v) => options.includes(v.value.trim()),
        query,
        hidden,
        bound,
        leading: () => <BindDot static />,
      }),
    [variables, options, query, hidden, bound],
  );
  const close = () => {
    onPreview?.(null);
    setOpen(false);
    setQuery("");
  };
  const pick = (name: string | null) => {
    if (name === null && variable) onValueChange?.(variable.value);
    onBind?.(name);
    close();
  };
  return (
    <div ref={field} className={cx("w-varfield", "w-keyfield", variable && "bound")}>
      {variable ? (
        <BoundChip
          name={variable.name}
          value={variable.value}
          title={`${variable.name} = ${variable.value}`}
          label={`${label}: bound to ${variable.name}, ${variable.value}. Change or detach`}
          onClick={() => setOpen(true)}
        />
      ) : (
        <Select
          label={label}
          variant="inline"
          options={options}
          {...(value ? { value } : {})}
          {...(placeholder !== undefined ? { placeholder } : {})}
          {...(onValueChange ? { onValueChange } : {})}
        />
      )}
      <BindDot
        label={
          variable ? `${label} is bound to ${variable.name}. Change or detach` : `Bind ${label} to a variable`
        }
        title={variable ? "Change or detach the variable" : "Bind to a variable"}
        open={open}
        onClick={() => (open ? close() : setOpen(true))}
      />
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
          empty="No variable holds one of these keywords"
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
