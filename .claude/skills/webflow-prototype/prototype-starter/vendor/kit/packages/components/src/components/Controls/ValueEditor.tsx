import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { cx } from "../../lib/cx";
import type { IconName } from "../../icons";
import { useControllable } from "../../lib/useControllable";
import { Button } from "../Button/Button";
import { IconButton } from "../IconButton/IconButton";
import { Field } from "../Field/Field";
import { NumberField, Suggestion, SuggestionList, suggestionId } from "../Inputs/Inputs";
import { WithTooltip } from "../Overlays/Overlays";
import { Popover } from "../Shell/Shell";
import { Kbd } from "../Status/Status";
import { formatHex } from "./color";
import { Choices, trim } from "./parts";
import {
  buildFluidClamp,
  cssVarName,
  evaluate,
  evaluateColor,
  preview,
  tokenize,
  varQueryAt,
  type EditorVariable,
  type EvalContext,
} from "./evaluate";

/** The helpers that build a value from a few fields, each writing one CSS function. */
export type ValueBuilder = "fluid" | "scale" | "mix" | "pick";

/** Each builder's button, with what it does and the CSS it writes in its tooltip. */
const BUILDERS: readonly { id: ValueBuilder; label: string; icon: IconName; about: string }[] = [
  {
    id: "fluid",
    label: "Fluid",
    icon: "spline",
    about: "Grows from the smallest size to the largest between two window widths. Writes clamp().",
  },
  {
    id: "scale",
    label: "Scale",
    icon: "variable",
    about: "A variable times a number: half is 0.5, double is 2. Writes calc().",
  },
  {
    id: "mix",
    label: "Mix",
    icon: "palette",
    about: "Two colour variables blended, as much of the first as you choose. Writes color-mix().",
  },
  {
    id: "pick",
    label: "Min / max",
    icon: "arrow-up-down",
    about: "The smaller or the larger of two values, whichever wins at the width. Writes min() or max().",
  },
];

interface BuilderFields {
  fluid: { minSize: number; maxSize: number; minWidth: number; maxWidth: number };
  scale: { variable: string; factor: number };
  mix: { first: string; second: string; amount: number };
  pick: { which: "Smaller" | "Larger"; first: string; second: string };
}

export interface ValueEditorProps {
  /** The value being edited. Pass this to control the draft from outside. */
  value?: string;
  /** The value at first when the editor manages its own draft. */
  defaultValue?: string;
  /** Called on every edit of the draft. */
  onValueChange?: (value: string) => void;
  /** Called with the draft when Apply (or Cmd/Ctrl+Enter) is pressed. */
  onApply: (value: string) => void;
  /** Called when Cancel is pressed. */
  onCancel?: () => void;
  /** Variables for var() completion and for working out the result. */
  variables?: readonly EditorVariable[];
  /** The viewport width the result is worked out at. */
  viewportWidth?: number;
  /** The root font size in px, for rem. */
  rootSize?: number;
  /** What 100% is in px, if known. */
  percentOf?: number;
  /** Widths to show a fluid value at, under the result. */
  previewWidths?: readonly number[];
  /** What the value is for, for screen readers: "Font size". */
  label?: string;
  className?: string;
}

const KIND_CLASS: Record<string, string> = {
  func: "fn",
  var: "vr",
  number: "nm",
  hex: "nm",
  string: "st",
  op: "pu",
  paren: "pu",
  comma: "pu",
};

/** The value drawn with syntax colouring, behind the transparent text of the editor. */
function Painted({ text }: { text: string }) {
  return (
    <>
      {tokenize(text).map((t) => {
        if (t.kind === "number" && t.unit) {
          const n = t.text.slice(0, t.text.length - t.unit.length);
          return (
            <span key={t.start} className="nm">
              {n}
              <span className="un">{t.text.slice(n.length)}</span>
            </span>
          );
        }
        const cls = t.kind === "func" && t.text.toLowerCase() === "var" ? "vr" : KIND_CLASS[t.kind];
        return cls ? (
          <span key={t.start} className={cls}>
            {t.text}
          </span>
        ) : (
          t.text
        );
      })}
      {/* A trailing newline needs a character after it, or the last line has no height. */}
      {"​"}
    </>
  );
}

const isScalable = (v: EditorVariable) =>
  v.type ? ["size", "number", "percentage"].includes(v.type) : evaluate(v.value, { viewportWidth: 1440 }).ok;
const isColor = (v: EditorVariable) => (v.type ? v.type === "color" : evaluateColor(v.value) !== null);
const varRef = (name: string) => `var(${cssVarName(name)})`;

/** The value a builder writes from its fields, or null when it can't yet (no variable chosen, equal widths). */
function build(b: ValueBuilder, f: BuilderFields, rootSize: number): string | null {
  switch (b) {
    case "fluid":
      return buildFluidClamp({ ...f.fluid, rootSize });
    case "scale": {
      const { variable, factor } = f.scale;
      if (!variable || !Number.isFinite(factor) || factor <= 0) return null;
      // Halves, thirds and quarters read better divided: calc(var(--x) / 2).
      const by = 1 / factor;
      return factor < 1 && Number.isInteger(Number(trim(by, 6)))
        ? `calc(${varRef(variable)} / ${trim(by, 6)})`
        : `calc(${varRef(variable)} * ${trim(factor, 4)})`;
    }
    case "mix":
      return f.mix.first && f.mix.second
        ? `color-mix(in oklch, ${varRef(f.mix.first)} ${trim(f.mix.amount, 1)}%, ${varRef(f.mix.second)})`
        : null;
    case "pick":
      return `${f.pick.which === "Smaller" ? "min" : "max"}(${f.pick.first.trim() || "0px"}, ${f.pick.second.trim() || "0px"})`;
  }
}

const same = (a: string, b: string) => a.replace(/\s+/g, " ").trim() === b.replace(/\s+/g, " ").trim();

/** The two arguments of a function's text, split at its one top-level comma, or null. */
function twoArgs(inner: string): [string, string] | null {
  let depth = 0;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === "," && depth === 0) {
      const a = inner.slice(0, i).trim();
      const b = inner.slice(i + 1).trim();
      return a && b && !twoArgs(b) ? [a, b] : null;
    }
  }
  return null;
}

/**
 * Which builder a value came from, with its fields read back from it, so the editor reopens on the builder that
 * made it. `exact` is true when the builder writes the value back unchanged; otherwise the fields are only a close
 * starting point, and changing them would rewrite the value.
 */
export function recogniseValue(
  text: string,
  variables: readonly EditorVariable[] = [],
  rootSize = 16,
): { builder: ValueBuilder; fields: Partial<BuilderFields>; exact: boolean } | null {
  const t = text.trim();
  const nameOf = (ref: string) => variables.find((v) => cssVarName(v.name) === ref)?.name;
  const px = (n: string, unit: string) => Number(n) * (unit.toLowerCase() === "rem" ? rootSize : 1);
  const done = <B extends ValueBuilder>(builder: B, fields: Pick<BuilderFields, B>) => {
    const all = { ...DEFAULT_FIELDS, ...fields } as BuilderFields;
    const back = build(builder, all, rootSize);
    return { builder, fields: fields as Partial<BuilderFields>, exact: back !== null && same(back, t) };
  };

  const clamp = /^clamp\(\s*([\d.]+)(rem|px)\s*,\s*(.+?)\s*,\s*([\d.]+)(rem|px)\s*\)$/i.exec(t);
  if (clamp) {
    const [, a = "", au = "", middle = "", d = "", du = ""] = clamp;
    const plus = /^(?:(-?[\d.]+)(rem|px)\s*\+\s*)?(-?[\d.]+)vw$/i.exec(middle);
    const minus = /^(-?[\d.]+)vw\s*-\s*([\d.]+)(rem|px)$/i.exec(middle);
    const slope = Number((plus ? plus[3] : minus?.[1]) ?? NaN) / 100;
    const intercept = plus
      ? plus[1]
        ? px(plus[1], plus[2] ?? "")
        : 0
      : minus
        ? -px(minus[2] ?? "", minus[3] ?? "")
        : NaN;
    if (Number.isFinite(slope) && slope !== 0 && Number.isFinite(intercept)) {
      const minSize = px(a, au);
      const maxSize = px(d, du);
      return done("fluid", {
        fluid: {
          minSize: Number(trim(minSize, 2)),
          maxSize: Number(trim(maxSize, 2)),
          minWidth: Math.round((minSize - intercept) / slope),
          maxWidth: Math.round((maxSize - intercept) / slope),
        },
      });
    }
  }
  const scale = /^calc\(\s*var\((--[\w-]+)\)\s*([*/])\s*([\d.]+)\s*\)$/i.exec(t);
  if (scale) {
    const variable = nameOf(scale[1] ?? "");
    const n = Number(scale[3]);
    if (variable && n > 0)
      return done("scale", { scale: { variable, factor: Number(trim(scale[2] === "/" ? 1 / n : n, 4)) } });
  }
  const mix =
    /^color-mix\(\s*in oklch\s*,\s*var\((--[\w-]+)\)\s*([\d.]+)%\s*,\s*var\((--[\w-]+)\)\s*\)$/i.exec(t);
  if (mix) {
    const first = nameOf(mix[1] ?? "");
    const second = nameOf(mix[3] ?? "");
    if (first && second) return done("mix", { mix: { first, second, amount: Number(mix[2]) } });
  }
  const pick = /^(min|max)\((.*)\)$/i.exec(t);
  const args = pick ? twoArgs(pick[2] ?? "") : null;
  if (pick && args)
    return done("pick", {
      pick: {
        which: pick[1]?.toLowerCase() === "min" ? "Smaller" : "Larger",
        first: args[0],
        second: args[1],
      },
    });
  return null;
}

const DEFAULT_FIELDS: BuilderFields = {
  fluid: { minSize: 16, maxSize: 24, minWidth: 375, maxWidth: 1440 },
  scale: { variable: "", factor: 2 },
  mix: { first: "", second: "", amount: 50 },
  pick: { which: "Smaller", first: "100%", second: "600px" },
};

/**
 * The editor for long values: a multi-line field with syntax colouring and var() completion, the result
 * worked out live ("= 24px at 1440 wide"), builders for the common values (a fluid size, a scaled variable, a colour
 * mix, min or max), and Cancel and Apply. A value a builder made reopens in that builder; a builder never replaces
 * a value you typed until you say so.
 */
export function ValueEditor({
  value,
  defaultValue = "",
  onValueChange,
  onApply,
  onCancel,
  variables = [],
  viewportWidth = 1440,
  rootSize = 16,
  percentOf,
  previewWidths = [375, 768, 1440],
  label = "Value",
  className,
}: ValueEditorProps) {
  const [text, setText] = useControllable(value, defaultValue, onValueChange);
  const [caret, setCaret] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const scalable = variables.filter(isScalable);
  const colors = variables.filter(isColor);
  const colorOf = (name: string) => {
    const v = colors.find((c) => c.name === name);
    const c = v ? evaluateColor(v.value, variables) : null;
    return c ? formatHex(c) : null;
  };
  // The value it opened on, read back: its builder opens with its fields, and stays linked when it's exact.
  const [found] = useState(() => recogniseValue(text, variables, rootSize));
  const [builder, setBuilder] = useState<ValueBuilder | null>(found?.builder ?? null);
  // Linked: the builder's fields write the value as they change. Typing in the value unlinks it.
  const [linked, setLinked] = useState(found?.exact ?? false);
  const [fields, setFields] = useState<BuilderFields>(() => ({
    fluid: found?.fields.fluid ?? DEFAULT_FIELDS.fluid,
    scale: found?.fields.scale ?? { variable: scalable[0]?.name ?? "", factor: 2 },
    mix: found?.fields.mix ?? {
      first: colors[0]?.name ?? "",
      second: colors[1]?.name ?? colors[0]?.name ?? "",
      amount: 50,
    },
    pick: found?.fields.pick ?? {
      which: "Smaller",
      first: scalable[0] ? varRef(scalable[0].name) : "100%",
      second: "600px",
    },
  }));
  const area = useRef<HTMLTextAreaElement>(null);
  const hl = useRef<HTMLPreElement>(null);
  const pendingCaret = useRef<number | null>(null);
  const listId = useId();

  useLayoutEffect(() => {
    const el = area.current;
    if (el && pendingCaret.current !== null) {
      el.setSelectionRange(pendingCaret.current, pendingCaret.current);
      pendingCaret.current = null;
    }
  }, [text]);

  const query = caret === null ? null : varQueryAt(text, caret);
  const bare = (query?.query ?? "").replace(/^-+/, "").toLowerCase();
  const suggestions =
    query === null ? [] : variables.filter((v) => cssVarName(v.name).slice(2).toLowerCase().includes(bare));
  const open = !dismissed && suggestions.length > 0;
  const at = Math.min(active, suggestions.length - 1);

  const ctx: EvalContext = { viewportWidth, rootSize, percentOf, variables };
  const result = preview(text, ctx);
  const across = result.fluid
    ? previewWidths.map((w) => {
        const r = evaluate(text, { ...ctx, viewportWidth: w });
        return { w, px: r.ok ? `${trim(r.value, 2)}px` : "–" };
      })
    : [];

  const edit = (next: string, nextCaret: number | null) => {
    setText(next);
    setCaret(nextCaret);
    setDismissed(false);
    setActive(0);
  };
  const insert = (v: EditorVariable) => {
    if (!query || caret === null) return;
    const name = cssVarName(v.name);
    const close = text[caret] === ")" ? "" : ")";
    const next = text.slice(0, query.from) + name + close + text.slice(caret);
    const after = query.from + name.length + close.length;
    pendingCaret.current = after;
    edit(next, after);
    setDismissed(true);
  };
  const built = builder ? build(builder, fields, rootSize) : null;
  /** Opens a builder, or closes the open one. On an empty value it writes straight away; otherwise it waits. */
  const toggle = (b: ValueBuilder) => {
    if (builder === b) {
      setBuilder(null);
      setLinked(false);
      return;
    }
    setBuilder(b);
    const empty = !text.trim();
    setLinked(empty);
    const next = build(b, fields, rootSize);
    if (empty && next !== null) edit(next, null);
  };
  /** Replaces the value with the builder's, and keeps them linked from then on. */
  const use = () => {
    if (built === null) return;
    setLinked(true);
    edit(built, null);
  };
  const setField = <K extends ValueBuilder>(key: K, v: BuilderFields[K]) => {
    const next = { ...fields, [key]: v };
    setFields(next);
    const out = linked ? build(key, next, rootSize) : null;
    if (out !== null) edit(out, null);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      onApply(text);
      return;
    }
    if (!open) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = suggestions.length;
      setActive((at + (e.key === "ArrowDown" ? 1 : -1) + n) % n);
    } else if (e.key === "Enter" || e.key === "Tab") {
      const v = suggestions[at];
      if (!v) return;
      e.preventDefault();
      insert(v);
    } else if (e.key === "Escape") {
      e.stopPropagation();
      setDismissed(true);
    }
  };
  const lines = text.split("\n").length;

  return (
    <div className={cx("w-ve", className)} role="group" aria-label={label}>
      <div className="w-ve-tools" role="group" aria-label="Build the value">
        {BUILDERS.map((b) => (
          <WithTooltip key={b.id} text={b.about} placement="below" wide>
            <Button
              size="sm"
              variant="ghost"
              icon={b.icon}
              aria-pressed={builder === b.id}
              aria-describedby={`${listId}-${b.id}`}
              onClick={() => toggle(b.id)}
            >
              {b.label}
            </Button>
            <span id={`${listId}-${b.id}`} className="w-sr">
              {b.about}
            </span>
          </WithTooltip>
        ))}
      </div>
      {builder && (
        <div className="w-ve-build" role="group" aria-label={BUILDERS.find((b) => b.id === builder)?.label}>
          {builder === "fluid" && (
            <div className="w-ve-form">
              <NumberField
                label="Smallest size"
                prefix="Min"
                unit="px"
                min={0}
                value={fields.fluid.minSize}
                onValueChange={(n) => setField("fluid", { ...fields.fluid, minSize: n })}
              />
              <NumberField
                label="Largest size"
                prefix="Max"
                unit="px"
                min={0}
                value={fields.fluid.maxSize}
                onValueChange={(n) => setField("fluid", { ...fields.fluid, maxSize: n })}
              />
              <NumberField
                label="From window width"
                prefix="From"
                unit="px"
                min={0}
                value={fields.fluid.minWidth}
                onValueChange={(n) => setField("fluid", { ...fields.fluid, minWidth: n })}
              />
              <NumberField
                label="To window width"
                prefix="To"
                unit="px"
                min={0}
                value={fields.fluid.maxWidth}
                onValueChange={(n) => setField("fluid", { ...fields.fluid, maxWidth: n })}
              />
              {fields.fluid.minWidth === fields.fluid.maxWidth && (
                <p className="w-ve-note">The two widths need to differ.</p>
              )}
            </div>
          )}
          {builder === "scale" &&
            (scalable.length ? (
              <div className="w-ve-form one">
                <Choices
                  label="Variable"
                  options={scalable.map((v) => v.name)}
                  value={fields.scale.variable}
                  onChange={(n) => setField("scale", { ...fields.scale, variable: n })}
                />
                <NumberField
                  label="Times"
                  prefix="×"
                  min={0}
                  step={0.25}
                  value={fields.scale.factor}
                  onValueChange={(n) => setField("scale", { ...fields.scale, factor: n })}
                />
              </div>
            ) : (
              <p className="w-ve-note">There are no size or number variables yet.</p>
            ))}
          {builder === "mix" &&
            (colors.length ? (
              <div className="w-ve-form one">
                <Choices
                  label="First colour"
                  options={colors.map((v) => v.name)}
                  swatch={(n) => colorOf(n)}
                  value={fields.mix.first}
                  onChange={(n) => setField("mix", { ...fields.mix, first: n })}
                />
                <Choices
                  label="Second colour"
                  options={colors.map((v) => v.name)}
                  swatch={(n) => colorOf(n)}
                  value={fields.mix.second}
                  onChange={(n) => setField("mix", { ...fields.mix, second: n })}
                />
                <NumberField
                  label="Amount of the first colour"
                  prefix="First"
                  unit="%"
                  min={0}
                  max={100}
                  value={fields.mix.amount}
                  onValueChange={(n) => setField("mix", { ...fields.mix, amount: n })}
                />
              </div>
            ) : (
              <p className="w-ve-note">There are no colour variables yet.</p>
            ))}
          {builder === "pick" && (
            <div className="w-ve-form">
              <Choices<"Smaller" | "Larger">
                className="w-ve-wide"
                label="Which one"
                options={["Smaller", "Larger"]}
                value={fields.pick.which}
                onChange={(which) => setField("pick", { ...fields.pick, which })}
              />
              <Field
                mono
                aria-label="First value"
                spellCheck={false}
                value={fields.pick.first}
                onChange={(e) => setField("pick", { ...fields.pick, first: e.target.value })}
              />
              <Field
                mono
                aria-label="Second value"
                spellCheck={false}
                value={fields.pick.second}
                onChange={(e) => setField("pick", { ...fields.pick, second: e.target.value })}
              />
            </div>
          )}
          {!linked && built !== null && (
            <div className="w-ve-writes">
              <span className="out" title={built}>
                {built}
              </span>
              <Button size="sm" onClick={use}>
                {text.trim() ? "Replace value" : "Use"}
              </Button>
            </div>
          )}
        </div>
      )}
      <div className="w-ve-code" style={{ "--w-ve-rows": Math.min(8, Math.max(3, lines)) } as CSSProperties}>
        <pre ref={hl} className="w-ve-hl" aria-hidden="true">
          <Painted text={text} />
        </pre>
        <textarea
          ref={area}
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open ? suggestionId(listId, at) : undefined}
          className="w-ve-input"
          // A popover around the editor focuses the code first, over the builders above it.
          data-autofocus=""
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          value={text}
          onChange={(e) => {
            setLinked(false);
            edit(e.target.value, e.target.selectionStart);
          }}
          onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
          onKeyDown={onKeyDown}
          onBlur={() => setDismissed(true)}
          onFocus={() => setDismissed(false)}
          onScroll={(e) => {
            if (hl.current) {
              hl.current.scrollTop = e.currentTarget.scrollTop;
              hl.current.scrollLeft = e.currentTarget.scrollLeft;
            }
          }}
        />
      </div>
      {open && (
        <SuggestionList id={listId} label="Variables" className="w-ve-list">
          {suggestions.map((v, i) => {
            const c = isColor(v) ? evaluateColor(v.value, variables) : null;
            return (
              <Suggestion key={v.name} listId={listId} index={i} active={i === at} onPick={() => insert(v)}>
                {c ? (
                  <span className="w-ve-chip" style={{ "--w-ve-c": v.value } as CSSProperties} />
                ) : (
                  <span className="w-ve-chip none" />
                )}
                <span className="tx">{cssVarName(v.name)}</span>
                <span className="k">{v.value}</span>
              </Suggestion>
            );
          })}
        </SuggestionList>
      )}

      <div className={cx("w-ve-result", !result.ok && "off")} role="status">
        {result.color && <span className="w-ve-chip" style={{ "--w-ve-c": result.color } as CSSProperties} />}
        <span>{result.text}</span>
        {!result.ok && result.reason && <span className="why">{result.reason}</span>}
      </div>
      {across.length > 0 && (
        <div className="w-ve-widths" role="group" aria-label="At other widths">
          {across.map(({ w, px }) => (
            <span key={w}>
              <b>{px}</b> at {w}
            </span>
          ))}
        </div>
      )}

      <div className="w-ve-foot">
        <span className="hint">
          <Kbd keys={["mod", "enter"]} /> to apply
        </span>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" variant="primary" onClick={() => onApply(text)}>
          Apply
        </Button>
      </div>
    </div>
  );
}

export interface ValueFieldProps {
  /** The value. Pass this to control it from outside. */
  value?: string;
  /** The value at first when the field manages itself. */
  defaultValue?: string;
  /** Called when the value is typed or applied from the editor. */
  onValueChange?: (value: string) => void;
  /** What the field sets: "Font size". */
  label: string;
  /** Variables for the editor's completion and result. */
  variables?: readonly EditorVariable[];
  /** The viewport width the editor works the result out at. */
  viewportWidth?: number;
  /** The root font size in px. */
  rootSize?: number;
  /** What 100% is in px, if known. */
  percentOf?: number;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * A one-line field for values that can be long, such as clamp() or a font stack. It shows the start of the
 * value; the expand button or Option+Enter opens the value editor in a popover.
 */
export function ValueField({
  value,
  defaultValue = "",
  onValueChange,
  label,
  variables,
  viewportWidth,
  rootSize,
  percentOf,
  placeholder,
  disabled,
  className,
}: ValueFieldProps) {
  const [current, setCurrent] = useControllable(value, defaultValue, onValueChange);
  const [open, setOpen] = useState(false);
  const expand = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <Field
        bare
        mono
        className={cx("w-vf", className)}
        ref={input}
        aria-label={label}
        aria-keyshortcuts="Alt+Enter"
        spellCheck={false}
        placeholder={placeholder}
        disabled={disabled}
        value={current}
        title={current}
        onChange={(e) => setCurrent(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.altKey) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        trailing={
          <IconButton
            ref={expand}
            icon="maximize"
            size="sm"
            label={`Edit ${label} in the value editor`}
            disabled={disabled}
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          />
        }
      />
      {open && (
        <Popover anchor={expand} align="end" label={`Edit ${label}`} onClose={close}>
          <ValueEditor
            label={label}
            defaultValue={current}
            variables={variables}
            viewportWidth={viewportWidth}
            rootSize={rootSize}
            percentOf={percentOf}
            onApply={(v) => {
              setCurrent(v);
              setOpen(false);
              input.current?.focus();
            }}
            onCancel={() => {
              setOpen(false);
              expand.current?.focus();
            }}
          />
        </Popover>
      )}
    </>
  );
}
