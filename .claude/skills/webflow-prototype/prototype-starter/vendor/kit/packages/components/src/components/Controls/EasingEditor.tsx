import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { cx } from "../../lib/cx";
import { useControllable } from "../../lib/useControllable";
import { Button } from "../Button/Button";
import { NumberField } from "../Inputs/Inputs";
import { arrowStep } from "./parts";
import {
  bezierAt,
  EASING_PRESETS,
  formatBezier,
  parseEasing,
  sameBezier,
  type Bezier,
  type EasingPreset,
} from "./easing";

export interface EasingEditorProps {
  /** A CSS easing: "cubic-bezier(0.64, 0.05, 0, 1)" or a keyword. Pass this to control it from outside. */
  value?: string;
  /** The easing at first when the editor manages itself. */
  defaultValue?: string;
  /** Called with the curve, always written as cubic-bezier(a, b, c, d). */
  onValueChange?: (value: string) => void;
  /** The named curves to offer. Weftly's own and the CSS keywords by default. */
  presets?: readonly EasingPreset[];
  /** How long Play takes, in ms. */
  duration?: number;
  /** Its name for screen readers. */
  label?: string;
  className?: string;
}

const Y_MIN = -1;
const Y_MAX = 2;
const fit = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const r2 = (n: number) => Math.round(n * 100) / 100;
const curvePath = ([x1, y1, x2, y2]: Bezier) =>
  `M0 100 C${x1 * 100} ${(1 - y1) * 100} ${x2 * 100} ${(1 - y2) * 100} 100 0`;
const TRAIL = Array.from({ length: 11 }, (_, i) => i / 10);

/**
 * A cubic-bezier editor: drag the two handles (or move them with the arrow keys), type the four numbers,
 * or start from a preset. Play runs a dot along a track with the curve.
 */
export function EasingEditor({
  value,
  defaultValue = formatBezier(EASING_PRESETS[0]?.value ?? [0.25, 0.1, 0.25, 1]),
  onValueChange,
  presets = EASING_PRESETS,
  duration = 800,
  label = "Easing",
  className,
}: EasingEditorProps) {
  const [text, setText] = useControllable(value, defaultValue, onValueChange);
  const curve: Bezier = parseEasing(text) ?? [0.25, 0.1, 0.25, 1];
  const box = useRef<HTMLDivElement>(null);
  const runner = useRef<HTMLSpanElement>(null);
  const css = formatBezier(curve);
  const set = (next: Bezier) => setText(formatBezier(next.map(r2) as unknown as Bezier));

  const moveHandle = (which: 0 | 1, x: number, y: number) => {
    const next = [...curve] as [number, number, number, number];
    next[which * 2] = fit(x, 0, 1);
    next[which * 2 + 1] = fit(y, Y_MIN, Y_MAX);
    set(next);
  };
  const handleProps = (which: 0 | 1) => {
    const [x, y] = [curve[which * 2] as number, curve[which * 2 + 1] as number];
    const name = which === 0 ? "Start handle" : "End handle";
    return {
      role: "slider" as const,
      tabIndex: 0,
      "aria-label": name,
      "aria-valuemin": Y_MIN,
      "aria-valuemax": Y_MAX,
      "aria-valuenow": y,
      "aria-valuetext": `x ${x}, y ${y}`,
      className: "w-ez-h",
      style: { left: `${x * 100}%`, top: `${(1 - y) * 100}%` },
      onKeyDown: (e: KeyboardEvent<HTMLSpanElement>) => {
        const step = arrowStep(e, 0.01);
        if (!step) return;
        e.preventDefault();
        moveHandle(which, x + step.dx, y + step.dy);
      },
      onPointerDown: (e: PointerEvent<HTMLSpanElement>) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.focus();
        e.currentTarget.setPointerCapture?.(e.pointerId);
      },
      onPointerMove: (e: PointerEvent<HTMLSpanElement>) => {
        const r = box.current?.getBoundingClientRect();
        if (!r?.width || !e.currentTarget.hasPointerCapture?.(e.pointerId)) return;
        moveHandle(which, (e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height);
      },
    };
  };

  const play = () => {
    const el = runner.current;
    const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!el?.animate || still) return;
    el.animate([{ transform: "translateX(0)" }, { transform: "translateX(100%)" }], {
      duration,
      easing: css,
      fill: "forwards",
    });
  };

  const fields: [string, string, number, number][] = [
    ["X1", "Start handle x", 0, 1],
    ["Y1", "Start handle y", Y_MIN, Y_MAX],
    ["X2", "End handle x", 0, 1],
    ["Y2", "End handle y", Y_MIN, Y_MAX],
  ];

  return (
    <div className={cx("w-ez", className)} role="group" aria-label={label}>
      <div className="w-ez-plot">
        <div ref={box} className="w-ez-box">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path className="ref" d="M0 100 L100 0" />
            <path className="arm" d={`M0 100 L${curve[0] * 100} ${(1 - curve[1]) * 100}`} />
            <path className="arm" d={`M100 0 L${curve[2] * 100} ${(1 - curve[3]) * 100}`} />
            <path className="curve" d={curvePath(curve)} />
          </svg>
          <span {...handleProps(0)} />
          <span {...handleProps(1)} />
        </div>
      </div>

      <div className="w-ez-fields">
        {fields.map(([prefix, name, min, max], i) => (
          <NumberField
            key={prefix}
            label={name}
            prefix={prefix}
            min={min}
            max={max}
            step={0.01}
            value={curve[i] as number}
            onValueChange={(n) => {
              const next = [...curve] as [number, number, number, number];
              next[i] = n;
              set(next);
            }}
          />
        ))}
      </div>

      <div className="w-ez-presets" role="group" aria-label="Presets">
        {presets.map((p) => {
          const on = sameBezier(p.value, curve);
          return (
            <button
              key={p.name}
              type="button"
              aria-pressed={on}
              className={cx("w-ez-preset", on && "on")}
              title={formatBezier(p.value)}
              onClick={() => set(p.value)}
            >
              <svg viewBox="-10 -30 120 160" aria-hidden="true">
                <path d={curvePath(p.value)} />
              </svg>
              <span className="tx">{p.name}</span>
            </button>
          );
        })}
      </div>

      <div className="w-ez-run">
        <Button size="sm" icon="play" onClick={play}>
          Play
        </Button>
        <span className="w-ez-track" style={{ "--w-ez-dur": `${duration}ms` } as CSSProperties}>
          {TRAIL.map((t) => (
            <i key={t} className="ghost" style={{ "--w-ez-at": bezierAt(curve, t) } as CSSProperties} />
          ))}
          <span ref={runner} className="w-ez-runner">
            <i className="dot" />
          </span>
        </span>
      </div>

      <output className="w-ez-out">{css}</output>
    </div>
  );
}
