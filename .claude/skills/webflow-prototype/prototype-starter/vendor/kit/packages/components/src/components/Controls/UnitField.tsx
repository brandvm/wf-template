import { useState } from "react";
import { useControllable } from "../../lib/useControllable";
import { NumberField } from "../Inputs/Inputs";
import { trim } from "./parts";
import {
  DEFAULT_UNITS,
  formatUnitValue,
  parseUnitValue,
  switchUnit,
  type UnitContext,
  type UnitValue,
} from "./units";

export interface UnitFieldProps {
  /** A length as CSS writes it: "24px", "1.5rem", "auto". Pass this to control it from outside. */
  value?: string;
  /** The length at first when the field manages itself. */
  defaultValue?: string;
  /** Called with the new length, written as CSS. */
  onValueChange?: (value: string) => void;
  /** The units on offer, in menu order. Include "auto" to offer it. */
  units?: readonly string[];
  /** The root font size in px, for converting rem (and em, unless the context says otherwise). */
  rootSize?: number;
  /** What %, vw, vh and em are measured against. Without it those switches keep the number. */
  context?: Omit<UnitContext, "rootSize">;
  /** How much one arrow press or one pixel of dragging changes it. Defaults to 1, or 0.1 for rem and em. */
  step?: number;
  min?: number;
  max?: number;
  /** A short visible label before the number, which is also the handle to drag: "W", "Gap". */
  prefix?: string;
  /** Its name for screen readers. */
  label: string;
  disabled?: boolean;
  className?: string;
}

const stepFor = (unit: string) => (unit === "rem" || unit === "em" ? 0.1 : 1);

/**
 * A length with a unit menu: a NumberField with `units`, reading and writing CSS. Type "2rem" or "auto" and it is
 * read as such; switching the unit converts the number where it can (px, rem and em always; %, vw and vh with a
 * context). "auto" turns the number off.
 */
export function UnitField({
  value,
  defaultValue = "0px",
  onValueChange,
  units = DEFAULT_UNITS,
  rootSize = 16,
  context,
  step,
  min = -Infinity,
  max = Infinity,
  prefix,
  label,
  disabled,
  className,
}: UnitFieldProps) {
  const [current, setCurrent] = useControllable(value, defaultValue, onValueChange);
  const firstUnit = units.find((u) => u !== "auto") ?? "px";
  const parsed: UnitValue = parseUnitValue(current, [...units, "auto"], firstUnit) ?? {
    value: 0,
    unit: firstUnit,
  };
  const auto = parsed.value === null;
  const [remembered, setRemembered] = useState<UnitValue | null>(auto ? null : parsed);
  const ctx: UnitContext = { rootSize, ...context };

  const set = (next: UnitValue) => {
    if (next.value === null) {
      if (!auto) setRemembered(parsed);
      setCurrent("auto");
      return;
    }
    setCurrent(formatUnitValue({ ...next, value: Math.max(min, Math.min(max, next.value)) }));
  };

  return (
    <NumberField
      className={className}
      label={label}
      prefix={prefix}
      disabled={disabled}
      min={min}
      max={max}
      step={step ?? stepFor(parsed.unit)}
      precision={4}
      value={parsed.value}
      onValueChange={(n) => set({ value: Number(trim(n, 4)), unit: parsed.unit })}
      none="Auto"
      valueText={auto ? "auto" : `${trim(parsed.value ?? 0)} ${parsed.unit}`}
      unit={parsed.unit}
      units={units.map((u) => ({ value: u, label: u === "auto" ? "Auto" : u }))}
      onUnitChange={(u) => {
        if (u !== parsed.unit) set(switchUnit(parsed, u, ctx, remembered ?? undefined));
      }}
      onText={(text) => {
        const typed = parseUnitValue(text, units, auto ? firstUnit : parsed.unit);
        if (typed) set(typed);
        return true;
      }}
    />
  );
}
