// Small pieces shared by the custom controls. Not exported from the library.
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from "react";
import { cx } from "../../lib/cx";
import { Segmented } from "../Segmented/Segmented";

/** The change an arrow key asks for: one step, or ten with Shift. Null for any other key. */
export function arrowStep(e: KeyboardEvent, step = 1): { dx: number; dy: number } | null {
  const by = step * (e.shiftKey ? 10 : 1);
  switch (e.key) {
    case "ArrowRight":
      return { dx: by, dy: 0 };
    case "ArrowLeft":
      return { dx: -by, dy: 0 };
    case "ArrowUp":
      return { dx: 0, dy: by };
    case "ArrowDown":
      return { dx: 0, dy: -by };
    default:
      return null;
  }
}

/** Where a pointer is inside an element, each axis 0–1 and clamped. y is 0 at the top. */
export function pointerIn(e: PointerEvent<HTMLElement>): { x: number; y: number } {
  const r = e.currentTarget.getBoundingClientRect();
  const fit = (n: number) => Math.max(0, Math.min(1, n));
  return {
    x: r.width ? fit((e.clientX - r.left) / r.width) : 0,
    y: r.height ? fit((e.clientY - r.top) / r.height) : 0,
  };
}

/** Pointer handlers that capture the pointer and report every position while it is held. */
export function dragHandlers(onAt: (at: { x: number; y: number }, e: PointerEvent<HTMLElement>) => void) {
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.currentTarget.focus();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      onAt(pointerIn(e), e);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) onAt(pointerIn(e), e);
    },
  };
}

/** The thumb's radius in px. A track keeps its thumb this far in from each end, so it never overflows. */
export const TRACK_INSET = 7;

/**
 * A left-to-right gradient whose first and last colours sit at the thumb's centre at each end, so the
 * colour under the thumb is the value it shows.
 */
export function insetGradient(stops: readonly string[]): string {
  const last = stops.length - 1;
  const at = stops.map((c, i) =>
    i === 0 ? `${c} ${TRACK_INSET}px` : i === last ? `${c} calc(100% - ${TRACK_INSET}px)` : c,
  );
  return `linear-gradient(to right, ${at.join(", ")})`;
}

export interface TrackProps {
  /** Its name for screen readers. */
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
  /** What a screen reader says for the value: "50%". */
  valueText?: string;
  /** The painted track. Build it with insetGradient so the ends line up with the thumb. */
  background: string;
  /** The track painted in Display P3, used where the browser supports it. */
  backgroundP3?: string;
  /** The thumb's fill. */
  thumb?: string;
  className?: string;
  children?: ReactNode;
}

/**
 * A horizontal slider painted with a gradient: the colour picker's hue and alpha tracks. The thumb's
 * centre travels between the two inset ends, so at 0 and at the maximum it stays inside the track.
 */
export function Track({
  label,
  value,
  max,
  onChange,
  valueText,
  background,
  backgroundP3,
  thumb,
  className,
}: TrackProps) {
  const set = (n: number) => onChange(Math.max(0, Math.min(max, Math.round(n))));
  const fromPointer = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const span = r.width - 2 * TRACK_INSET;
    return span > 0 ? Math.max(0, Math.min(1, (e.clientX - r.left - TRACK_INSET) / span)) : 0;
  };
  return (
    <span
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      aria-valuetext={valueText}
      className={cx("w-ctl-track", className)}
      style={{ "--w-ctl-track-bg": background, "--w-ctl-track-bg-p3": backgroundP3 } as CSSProperties}
      onKeyDown={(e) => {
        const step = arrowStep(e);
        const next = e.key === "Home" ? 0 : e.key === "End" ? max : step ? value + step.dx + step.dy : null;
        if (next === null) return;
        e.preventDefault();
        set(next);
      }}
      {...dragHandlers((_, e) => set(fromPointer(e) * max))}
    >
      <b
        style={{
          left: `calc(${TRACK_INSET}px + (100% - ${2 * TRACK_INSET}px) * ${value / max})`,
          background: thumb,
        }}
      />
    </span>
  );
}

/** Numbers as written in CSS: at most `places` decimals, no trailing zeros, no negative zero. */
export function trim(n: number, places = 3): string {
  const r = Number(n.toFixed(places));
  return String(Object.is(r, -0) ? 0 : r);
}

export interface ChoicesProps<T extends string> {
  /** The group's name for screen readers. */
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  /** For options that are colours: each option's colour, drawn as a swatch before it. */
  swatch?: (value: T) => string | null | undefined;
}

/**
 * A small wrapping group of values to pick from: a Segmented control with `wrap`, as a radiogroup. Used instead of
 * a Select inside popovers, where every option stays in view.
 */
export function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
  swatch,
}: ChoicesProps<T>) {
  return (
    <Segmented<T>
      wrap
      semantics="radio"
      label={label}
      className={className}
      options={options.map((o) => ({ value: o, label: o, swatch: swatch?.(o) ?? undefined }))}
      value={value}
      onValueChange={onChange}
    />
  );
}
