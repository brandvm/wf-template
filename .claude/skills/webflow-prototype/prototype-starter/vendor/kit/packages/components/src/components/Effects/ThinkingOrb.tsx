import { useCallback, useEffect, useRef, type CanvasHTMLAttributes, type Ref } from "react";
import { cx } from "../../lib/cx";
import { useLive, useReducedMotion } from "./live";
import { drawOrb, type OrbState } from "./orb";

export type { OrbState };

const NAMES: Record<OrbState, string> = {
  thinking: "Thinking",
  searching: "Searching",
  working: "Working",
  listening: "Listening",
};

/** The moment drawn when the orb stands still (reduced motion): a pose where each state reads clearly. */
const STILL = 1.3;

export interface ThinkingOrbProps extends Omit<CanvasHTMLAttributes<HTMLCanvasElement>, "children"> {
  /** What the assistant is doing: a turning globe, two orbits, a pulsing ring, or a wave. */
  state?: OrbState;
  /** Its width and height in px, 16 to 64. 20 sits beside a line of text. */
  size?: number;
  /** "mono" is the text colour; "accent" is the accent blue. */
  tone?: "mono" | "accent";
  /** Its name for screen readers. Defaults to the state's: "Thinking", "Searching", "Working", "Listening". */
  label?: string;
  /** Holds the current frame still. */
  paused?: boolean;
  ref?: Ref<HTMLCanvasElement>;
}

/**
 * A small round indicator that the assistant is busy, drawn as dots on a canvas. It animates only while it's on
 * screen and the page is shown, and stands still with reduced motion. Put the words beside it ("Thinking…").
 */
export function ThinkingOrb({
  state = "thinking",
  size = 20,
  tone = "mono",
  label,
  paused = false,
  className,
  style,
  ref,
  ...rest
}: ThinkingOrbProps) {
  const px = Math.round(Math.min(64, Math.max(16, size)));
  const own = useRef<HTMLCanvasElement | null>(null);
  const clock = useRef(STILL);
  const live = useLive(own);
  const still = useReducedMotion();
  const setRef = useCallback(
    (el: HTMLCanvasElement | null) => {
      own.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );

  useEffect(() => {
    const canvas = own.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const ratio = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = Math.round(px * ratio);
    canvas.height = Math.round(px * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    // The dots take the canvas's own CSS colour, which its tone sets from the tokens.
    const color = getComputedStyle(canvas).color || "white";
    if (still) clock.current = STILL;
    const draw = () => drawOrb(ctx, state, px, clock.current, color);
    draw();
    if (still || paused || !live) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      clock.current += Math.min(0.1, (now - last) / 1000);
      last = now;
      draw();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [state, px, tone, paused, live, still]);

  return (
    <canvas
      ref={setRef}
      role="img"
      aria-label={label ?? NAMES[state]}
      data-state={state}
      data-tone={tone}
      className={cx("w-orb", className)}
      style={{ width: px, height: px, ...style }}
      {...rest}
    />
  );
}
