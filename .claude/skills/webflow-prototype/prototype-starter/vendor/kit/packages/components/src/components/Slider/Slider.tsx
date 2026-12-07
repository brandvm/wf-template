import type { KeyboardEvent, PointerEvent } from "react";
import { cx } from "../../lib/cx";
import { useControllable } from "../../lib/useControllable";

export interface SliderProps {
  /** 0 to 100. Pass this to control it from outside. */
  value?: number;
  /** Its starting value when the slider manages itself. */
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  /** The name of the low end, shown on the left. Always name both ends. */
  left?: string;
  /** The name of the high end, shown on the right. */
  right?: string;
  /** Its name for screen readers. Defaults to "right over left". */
  label?: string;
  className?: string;
}

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/** A value between two named ends, where the feel matters more than the exact number. */
export function Slider({
  value,
  defaultValue = 50,
  onValueChange,
  left,
  right,
  label,
  className,
}: SliderProps) {
  const [current, setCurrent] = useControllable(value, defaultValue, onValueChange);

  const fromPointer = (e: PointerEvent<HTMLSpanElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setCurrent(clamp(((e.clientX - r.left) / r.width) * 100));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLSpanElement>) => {
    const step = e.shiftKey ? 10 : 1;
    const delta =
      e.key === "ArrowRight" || e.key === "ArrowUp"
        ? step
        : e.key === "ArrowLeft" || e.key === "ArrowDown"
          ? -step
          : 0;
    const next = e.key === "Home" ? 0 : e.key === "End" ? 100 : delta ? clamp(current + delta) : null;
    if (next === null) return;
    e.preventDefault();
    setCurrent(next);
  };

  return (
    <div className={cx("w-slider", className)}>
      {left && <span>{left}</span>}
      <span
        className="tr"
        role="slider"
        tabIndex={0}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={current}
        aria-label={label ?? (left && right ? `${right} over ${left}` : "Value")}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.focus();
          e.currentTarget.setPointerCapture?.(e.pointerId);
          fromPointer(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture?.(e.pointerId)) fromPointer(e);
        }}
      >
        <i style={{ width: `${current}%` }} />
        <b style={{ left: `${current}%` }} />
      </span>
      {right && <span>{right}</span>}
    </div>
  );
}
