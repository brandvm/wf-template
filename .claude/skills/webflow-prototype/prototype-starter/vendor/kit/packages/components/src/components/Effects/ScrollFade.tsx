import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type Ref,
  type UIEvent,
} from "react";
import { cx } from "../../lib/cx";

export interface ScrollFadeProps extends HTMLAttributes<HTMLDivElement> {
  /** Which way it scrolls: "y" (down, the default) or "x" (across). */
  axis?: "y" | "x";
  /** How far each fade reaches into the content, in px. */
  size?: number;
  /** Its name for screen readers, said when its Tab stop is reached: "Pages". */
  label?: string;
  ref?: Ref<HTMLDivElement>;
}

interface Edges {
  overflows: boolean;
  atStart: boolean;
  atEnd: boolean;
}
const NONE: Edges = { overflows: false, atStart: true, atEnd: true };

/**
 * A scrolling area whose edges fade out while there's more beyond them, so a cut-off row reads as "keep going"
 * rather than "broken". When it overflows it's a Tab stop, so the arrow keys and Page Up and Down can scroll it.
 * Give it a height (or a flex parent that limits it).
 */
export function ScrollFade({
  axis = "y",
  size = 24,
  label,
  className,
  style,
  onScroll,
  children,
  ref,
  ...rest
}: ScrollFadeProps) {
  const own = useRef<HTMLDivElement | null>(null);
  const [edges, setEdges] = useState<Edges>(NONE);
  const setRef = useCallback(
    (el: HTMLDivElement | null) => {
      own.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );

  const measure = useCallback(() => {
    const el = own.current;
    if (!el) return;
    const along = axis === "y";
    // Math.abs: a right-to-left page scrolls sideways with negative offsets.
    const offset = Math.abs(along ? el.scrollTop : el.scrollLeft);
    const view = along ? el.clientHeight : el.clientWidth;
    const total = along ? el.scrollHeight : el.scrollWidth;
    const next = { overflows: total - view > 1, atStart: offset <= 1, atEnd: offset + view >= total - 1 };
    setEdges((now) =>
      now.overflows === next.overflows && now.atStart === next.atStart && now.atEnd === next.atEnd
        ? now
        : next,
    );
  }, [axis]);

  // Measure again whenever the area or its content changes size: a window resize, rows added or removed.
  useLayoutEffect(() => {
    const el = own.current;
    if (!el) return;
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const child of Array.from(el.children)) observer.observe(child);
    return () => observer.disconnect();
  }, [measure, children]);

  const named = edges.overflows && label !== undefined;
  return (
    // A scrolling area that overflows is a Tab stop, as browsers make it by default, so the keyboard can scroll it.
    <div
      ref={setRef}
      className={cx("w-scroll-fade", className)}
      data-axis={axis}
      data-at-start={edges.atStart || undefined}
      data-at-end={edges.atEnd || undefined}
      tabIndex={edges.overflows ? 0 : undefined}
      role={named ? "region" : undefined}
      aria-label={named ? label : undefined}
      onScroll={(e: UIEvent<HTMLDivElement>) => {
        measure();
        onScroll?.(e);
      }}
      style={{ "--w-fade": `${size}px`, ...style } as CSSProperties}
      {...rest}
    >
      {children}
    </div>
  );
}
