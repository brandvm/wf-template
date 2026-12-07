import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { cx } from "../../lib/cx";
import { useControllable } from "../../lib/useControllable";
import { Field } from "../Field/Field";
import { Icon } from "../Icon/Icon";
import { Suggestion, SuggestionList, suggestionId } from "../Inputs/Inputs";
import { Segmented } from "../Segmented/Segmented";

/** A font family the picker offers. */
export interface FontFamily {
  /** Its name: "Inter". This is the value the picker gives back. */
  family: string;
  /** The weights it has. Defaults to 400 and 700. */
  weights?: readonly number[];
  /** The generic family to fall back on while it loads: "sans-serif", "serif", "monospace". */
  fallback?: string;
  /** How to draw it in CSS when that isn't its name: "system-ui". */
  css?: string;
}

/** Families that are on nearly every computer. */
export const SYSTEM_FONTS: readonly FontFamily[] = [
  { family: "System UI", css: "system-ui", weights: [100, 200, 300, 400, 500, 600, 700, 800, 900] },
  { family: "Arial", fallback: "sans-serif" },
  { family: "Helvetica", fallback: "sans-serif" },
  { family: "Verdana", fallback: "sans-serif" },
  { family: "Tahoma", fallback: "sans-serif" },
  { family: "Trebuchet MS", fallback: "sans-serif" },
  { family: "Georgia", fallback: "serif" },
  { family: "Times New Roman", fallback: "serif" },
  { family: "Courier New", fallback: "monospace" },
];

/** The names of the standard weights: 400 is "Regular". */
export const WEIGHT_NAMES: Readonly<Record<number, string>> = {
  100: "Thin",
  200: "Extra light",
  300: "Light",
  400: "Regular",
  500: "Medium",
  600: "Semibold",
  700: "Bold",
  800: "Extra bold",
  900: "Black",
};

/** The CSS font-family that draws a family: its own name, quoted, then its fallback. */
export function fontStack(f: FontFamily): string {
  return f.css ?? `"${f.family}", ${f.fallback ?? "sans-serif"}`;
}

/** The weight in `weights` closest to `wanted`; ties go to the heavier one. */
export function nearestWeight(wanted: number, weights: readonly number[]): number {
  return weights.reduce(
    (best, w) =>
      Math.abs(w - wanted) < Math.abs(best - wanted) ||
      (Math.abs(w - wanted) === Math.abs(best - wanted) && w > best)
        ? w
        : best,
    weights[0] ?? wanted,
  );
}

export interface FontPickerProps {
  /** The chosen family. Pass this to control it from outside. */
  value?: string;
  /** The family at first when the picker manages itself. */
  defaultValue?: string;
  onValueChange?: (family: string) => void;
  /** The chosen weight. Pass this to control it from outside. */
  weight?: number;
  /** The weight at first when the picker manages itself. */
  defaultWeight?: number;
  onWeightChange?: (weight: number) => void;
  /** The project's own fonts, listed first. */
  projectFonts?: readonly FontFamily[];
  /** The system families listed after them. */
  systemFonts?: readonly FontFamily[];
  /** Its name for screen readers. */
  label?: string;
  className?: string;
}

/**
 * Pick a font family and weight. Families are drawn in their own font, the project's first, and can be
 * searched; the weights shown are the ones the chosen family has.
 */
export function FontPicker({
  value,
  defaultValue,
  onValueChange,
  weight,
  defaultWeight = 400,
  onWeightChange,
  projectFonts = [],
  systemFonts = SYSTEM_FONTS,
  label = "Font",
  className,
}: FontPickerProps) {
  const all = [...projectFonts, ...systemFonts];
  const [family, setFamily] = useControllable(value, defaultValue ?? all[0]?.family ?? "", onValueChange);
  const [currentWeight, setWeight] = useControllable(weight, defaultWeight, onWeightChange);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<number | null>(null);
  const listId = useId();
  const list = useRef<HTMLDivElement>(null);

  const q = query.trim().toLowerCase();
  const match = (f: FontFamily) => !q || f.family.toLowerCase().includes(q);
  const groups = [
    { label: "In this project", fonts: projectFonts.filter(match) },
    { label: "System", fonts: systemFonts.filter(match) },
  ]
    .filter((g) => g.fonts.length > 0)
    .map((g, n, gs) => ({ ...g, start: gs.slice(0, n).reduce((sum, x) => sum + x.fonts.length, 0) }));
  const shown = groups.flatMap((g) => g.fonts);
  const selectedIndex = shown.findIndex((f) => f.family === family);
  const at = Math.min(active ?? Math.max(0, selectedIndex), shown.length - 1);
  const chosen = all.find((f) => f.family === family);
  const weights = chosen?.weights ?? [400, 700];

  useLayoutEffect(() => {
    list.current?.querySelector<HTMLElement>(".is-hover")?.scrollIntoView?.({ block: "nearest" });
  }, [at]);

  const pick = (f: FontFamily) => {
    setFamily(f.family);
    const has = f.weights ?? [400, 700];
    if (!has.includes(currentWeight)) setWeight(nearestWeight(currentWeight, has));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (shown.length) setActive((at + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length);
    } else if ((e.key === "Home" || e.key === "End") && e.ctrlKey) {
      e.preventDefault();
      setActive(e.key === "Home" ? 0 : shown.length - 1);
    } else if (e.key === "Enter") {
      const f = shown[at];
      if (!f) return;
      e.preventDefault();
      pick(f);
    } else if (e.key === "Escape" && query) {
      e.stopPropagation();
      setQuery("");
      setActive(null);
    }
  };
  return (
    <div className={cx("w-fp", className)} role="group" aria-label={label}>
      <Field
        bare
        icon="search"
        role="combobox"
        aria-label="Find a font"
        aria-expanded="true"
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown.length ? suggestionId(listId, at) : undefined}
        placeholder="Find a font"
        spellCheck={false}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
      />
      <SuggestionList ref={list} id={listId} label="Font families" className="w-fp-list">
        {groups.map((g) => (
          <div key={g.label} role="group" aria-label={g.label}>
            <div className="w-fp-gl" aria-hidden="true">
              {g.label}
            </div>
            {g.fonts.map((f, n) => {
              const i = g.start + n;
              const on = f.family === family;
              return (
                <Suggestion
                  key={f.family}
                  listId={listId}
                  index={i}
                  active={i === at}
                  selected={on}
                  className="w-fp-opt"
                  style={{ "--w-fp-font": fontStack(f) } as CSSProperties}
                  onPick={() => {
                    setActive(i);
                    pick(f);
                  }}
                >
                  <span className="tx">{f.family}</span>
                  {on && (
                    <span className="chk">
                      <Icon name="check" size={12} />
                    </span>
                  )}
                </Suggestion>
              );
            })}
          </div>
        ))}
        {shown.length === 0 && <div className="w-fp-none">No font matches “{query.trim()}”</div>}
      </SuggestionList>
      <Segmented
        wrap
        semantics="radio"
        label="Weight"
        className="w-fp-weights"
        value={String(currentWeight)}
        onValueChange={(w) => setWeight(Number(w))}
        options={weights.map((w) => ({
          value: String(w),
          prefix: String(w),
          label: WEIGHT_NAMES[w] ?? String(w),
          style: { "--w-fp-font": chosen ? fontStack(chosen) : undefined, fontWeight: w } as CSSProperties,
        }))}
      />
    </div>
  );
}
