import {
  useCallback,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import { cx } from "../../lib/cx";
import { useLive } from "./live";

export interface BorderBeamProps extends HTMLAttributes<HTMLDivElement> {
  /** The one element the beam runs around: a card, the assistant's prompt box, a button. */
  children: ReactNode;
  /** The beam runs. Off, it fades out where it is. */
  active?: boolean;
  /** "ring" runs all the way round the edge; "line" runs along the bottom edge only, for a field. */
  variant?: "ring" | "line";
  /** "mono" is the text colour; "accent" is the accent blue, for a beam that marks the selected or main thing. */
  tone?: "mono" | "accent";
  /** One lap of the edge, in ms. */
  duration?: number;
  /** The corner radius in px. Leave it out to use the wrapped element's own. */
  radius?: number;
  ref?: Ref<HTMLDivElement>;
}

/**
 * A light that travels round the edge of what it wraps, while something runs: the assistant's prompt box while
 * it answers, a Push button while the push runs. Purely decorative: say what's happening in words too.
 */
export function BorderBeam({
  children,
  active = true,
  variant = "ring",
  tone = "mono",
  duration = 2000,
  radius,
  className,
  style,
  ref,
  ...rest
}: BorderBeamProps) {
  const own = useRef<HTMLDivElement | null>(null);
  const live = useLive(own);
  const setRef = useCallback(
    (el: HTMLDivElement | null) => {
      own.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );

  // Without a radius, follow the wrapped element's own corners, so the ring sits exactly on its edge.
  useLayoutEffect(() => {
    const el = own.current;
    const child = el?.firstElementChild;
    if (!el || radius !== undefined || !child) return;
    const read = parseFloat(getComputedStyle(child).borderTopLeftRadius);
    el.style.setProperty("--w-beam-r", `${Number.isFinite(read) ? read : 0}px`);
  }, [radius, children]);

  return (
    <div
      ref={setRef}
      className={cx("w-beam", className)}
      data-variant={variant}
      data-tone={tone}
      data-active={active || undefined}
      data-paused={!live || undefined}
      style={
        {
          "--w-beam-dur": `${duration}ms`,
          ...(radius !== undefined && { "--w-beam-r": `${radius}px` }),
          ...style,
        } as CSSProperties
      }
      {...rest}
    >
      {children}
      <span className="w-beam-fx" aria-hidden="true">
        <i className="w-beam-glow">
          <i />
        </i>
        <i className="w-beam-ring" />
      </span>
    </div>
  );
}
