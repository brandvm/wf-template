import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../../lib/cx";
import { rovingIndex } from "../../lib/roving";
import { WEBFLOW_BREAKPOINTS, cascade, type Breakpoint } from "../Canvas/Canvas";
import { Icon } from "../Icon/Icon";
import { IconButton } from "../IconButton/IconButton";
import { Tag } from "../Status/Status";

export interface AllWidthsProps {
  /** The widths to show, widest first. Webflow's four by default. */
  widths?: readonly Breakpoint[];
  /** Draws the page at a width. The frame is that many CSS pixels wide, then scaled down. */
  render?: (width: number) => ReactNode;
  /** The page's address at a width, loaded in a frame instead of `render`. */
  src?: (width: number) => string;
  /** The page's name, for the frames' accessible names: "Home". */
  page: string;
  /** How tall a slice of the page to show, in CSS pixels. */
  pageHeight?: number;
  /** The width you are working at now. Its frame is marked. */
  current?: number;
  /** Opens the page at a width. */
  onPick: (width: number) => void;
  /** Shows a close button and closes on Escape. */
  onClose?: () => void;
  /** Says what a width affects, after its name. Webflow's cascade by default. */
  describeWidth?: (width: number) => string;
  /** The scale when the space can't be measured, as in tests. */
  fallbackScale?: number;
}

const GAP = 16;

/**
 * The page at every breakpoint, side by side and scaled to fit. Each frame says its width and what it affects;
 * click one, or move to it with the arrow keys and press Enter, to work at that width.
 */
export function AllWidths({
  widths = WEBFLOW_BREAKPOINTS,
  render,
  src,
  page,
  pageHeight = 900,
  current,
  onPick,
  onClose,
  describeWidth = cascade,
  fallbackScale = 0.2,
}: AllWidthsProps) {
  const row = useRef<HTMLOListElement>(null);
  const id = useId();
  const [space, setSpace] = useState(0);

  useLayoutEffect(() => {
    const el = row.current;
    if (!el) return;
    const measure = () => setSpace(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const total = widths.reduce((sum, b) => sum + b.width, 0);
  const room = space - GAP * (widths.length - 1);
  const scale = room > 0 && total > 0 ? Math.min(1, room / total) : fallbackScale;

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Escape" && onClose) {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    const buttons = [...(row.current?.querySelectorAll<HTMLButtonElement>(".w-wf-width > .go") ?? [])];
    const next = rovingIndex(e.key, buttons.indexOf(e.currentTarget), buttons.length);
    if (next === null) return;
    e.preventDefault();
    buttons[next]?.focus();
  };

  return (
    <div className="w-wf-widths" role="group" aria-label={`${page} at every width`}>
      <div className="w-wf-widths-head">
        <span className="w-t-head">All widths</span>
        <span className="w-t-muted">{page}</span>
        <span className="sp" />
        {onClose && <IconButton icon="close" label="Close all widths" onClick={onClose} />}
      </div>
      <ol ref={row} className="w-wf-widths-row" style={{ gap: GAP }}>
        {widths.map((b) => {
          const on = b.width === current;
          const affects = describeWidth(b.width);
          const shown = { width: b.width * scale, height: pageHeight * scale };
          return (
            <li
              key={b.width}
              className={cx("w-wf-width", on && "on")}
              style={{ flex: `0 0 ${shown.width}px` }}
            >
              <span className="hd" aria-hidden="true">
                <Icon name={b.icon} size={14} />
                <b>{b.width}</b>
                <span className="nm">{b.name}</span>
                {on && <Tag tone="accent">Current</Tag>}
              </span>
              <span id={`${id}-${b.width}`} className="aff" aria-hidden="true">
                {affects.includes(" · ") ? affects.slice(affects.indexOf(" · ") + 3) : affects}
              </span>
              <div className="pv" style={shown} aria-hidden="true" inert>
                <div
                  className="pg"
                  style={{ width: b.width, height: pageHeight, transform: `scale(${scale})` }}
                >
                  {src ? (
                    <iframe title={`${page} at ${b.width}`} src={src(b.width)} tabIndex={-1} />
                  ) : (
                    render?.(b.width)
                  )}
                </div>
              </div>
              {/* eslint-disable-next-line no-restricted-syntax -- the cover over a width's drawn preview that opens it: a canvas hit area */}
              <button
                data-w-part="hit-area"
                type="button"
                className="go"
                aria-label={`Work at ${b.width} px, ${b.name}`}
                aria-describedby={`${id}-${b.width}`}
                aria-current={on ? "true" : undefined}
                onClick={() => onPick(b.width)}
                onKeyDown={onKeyDown}
              />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
