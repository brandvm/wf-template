import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Button, Field, Icon, IconButton, Row, cx, type IconName } from "@weftly/components";

/* ---------- Resize box ---------- */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type Handle = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";
const HANDLES: readonly Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
const HANDLE_NAME: Record<Handle, string> = {
  n: "top edge",
  ne: "top right corner",
  e: "right edge",
  se: "bottom right corner",
  s: "bottom edge",
  sw: "bottom left corner",
  w: "left edge",
  nw: "top left corner",
};

/** Apply a drag of (dx, dy) on one handle to a rect, never going below the minimum size. */
export function resizeRect(rect: Rect, handle: Handle | "move", dx: number, dy: number, min = 8): Rect {
  if (handle === "move") return { ...rect, x: rect.x + dx, y: rect.y + dy };
  let { x, y, width, height } = rect;
  if (handle.includes("e")) width = Math.max(min, width + dx);
  if (handle.includes("s")) height = Math.max(min, height + dy);
  if (handle.includes("w")) {
    const next = Math.max(min, width - dx);
    x += width - next;
    width = next;
  }
  if (handle.includes("n")) {
    const next = Math.max(min, height - dy);
    y += height - next;
    height = next;
  }
  return { x, y, width, height };
}

export interface ResizeBoxProps {
  /** Where the box is, in px, relative to its positioned parent. */
  rect: Rect;
  /** Called while dragging and on each key press. */
  onChange: (rect: Rect) => void;
  /** Called once when a drag ends, for the undo history. */
  onCommit?: (rect: Rect) => void;
  /** What is selected, for the label and screen readers. */
  label: string;
  /** The smallest width and height. */
  min?: number;
}

/**
 * The box around the selected element, with eight handles. Drag the box to move it and a handle to resize.
 * From the keyboard: arrows move, Alt+arrows resize, Shift makes either 10 px.
 */
export function ResizeBox({ rect, onChange, onCommit, label, min = 8 }: ResizeBoxProps) {
  const drag = useRef<{ handle: Handle | "move"; x: number; y: number; from: Rect; last: Rect } | null>(null);

  // One handler for the box and every handle: each says which it is with data-handle.
  const start = (e: PointerEvent<HTMLElement>) => {
    const handle = (e.currentTarget.dataset.handle ?? "move") as Handle | "move";
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { handle, x: e.clientX, y: e.clientY, from: rect, last: rect };
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    d.last = resizeRect(d.from, d.handle, e.clientX - d.x, e.clientY - d.y, min);
    onChange(d.last);
  };
  const end = () => {
    if (drag.current) onCommit?.(drag.current.last);
    drag.current = null;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const by = e.shiftKey ? 10 : 1;
    const delta: Record<string, [number, number]> = {
      ArrowLeft: [-by, 0],
      ArrowRight: [by, 0],
      ArrowUp: [0, -by],
      ArrowDown: [0, by],
    };
    const d = delta[e.key];
    if (!d) return;
    e.preventDefault();
    const next = resizeRect(rect, e.altKey ? "se" : "move", d[0], d[1], min);
    onChange(next);
    onCommit?.(next);
  };

  return (
    // The box is one focusable object that the arrow keys move and resize.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      className="we-box"
      role="group"
      aria-label={`${label}, ${Math.round(rect.width)} by ${Math.round(rect.height)}. Arrows move, Alt and arrows resize.`}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onKeyDown={onKeyDown}
    >
      <span className="name">{label}</span>
      <span className="size">
        {Math.round(rect.width)} × {Math.round(rect.height)}
      </span>
      {HANDLES.map((h) => (
        <span
          key={h}
          className={`h h-${h}`}
          role="presentation"
          title={`Drag the ${HANDLE_NAME[h]}`}
          data-handle={h}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
        />
      ))}
    </div>
  );
}

/* ---------- Drop indicator ---------- */

export interface DropIndicatorProps {
  /** The element being dragged over, in px, relative to the positioned parent. */
  rect: Rect;
  /** Where the dragged thing would land. */
  position: "before" | "after" | "inside";
  /** Lay the line out for a row (left/right edges) or a column (top/bottom edges). */
  axis?: "column" | "row";
  /** What it would land in or next to: "section_hero". */
  label?: string;
}

/** Shows where a dragged block will land: a line before or after an element, or a fill inside one. */
export function DropIndicator({ rect, position, axis = "column", label }: DropIndicatorProps) {
  const style =
    position === "inside"
      ? { left: rect.x, top: rect.y, width: rect.width, height: rect.height }
      : axis === "column"
        ? {
            left: rect.x,
            top: position === "before" ? rect.y - 1 : rect.y + rect.height - 1,
            width: rect.width,
          }
        : {
            top: rect.y,
            left: position === "before" ? rect.x - 1 : rect.x + rect.width - 1,
            height: rect.height,
          };
  return (
    <div className={cx("we-drop", position, position !== "inside" && axis)} style={style} role="presentation">
      {label && (
        <span>
          {position === "inside" ? "Into" : position === "before" ? "Before" : "After"} {label}
        </span>
      )}
    </div>
  );
}

/* ---------- Zoom control ---------- */

const STOPS = [25, 50, 75, 100, 125, 150, 200, 300, 400];

export interface ZoomControlProps {
  /** Percent: 100 is actual size. */
  zoom: number;
  onZoomChange: (zoom: number) => void;
  /** Fits the page to the canvas. */
  onFit?: () => void;
}

/** Zoom out, the current percent (click for 100%), zoom in, and fit. */
export function ZoomControl({ zoom, onZoomChange, onFit }: ZoomControlProps) {
  const lower = [...STOPS].reverse().find((s) => s < zoom);
  const higher = STOPS.find((s) => s > zoom);
  return (
    <Row gap={0} role="toolbar" aria-label="Zoom" style={{ display: "inline-flex" }}>
      <IconButton
        icon="zoom-out"
        label="Zoom out"
        disabled={lower === undefined}
        onClick={() => lower !== undefined && onZoomChange(lower)}
      />
      <Button
        variant="ghost"
        className="we-zoom"
        aria-label={`Zoom ${zoom}%. Press for 100%.`}
        onClick={() => onZoomChange(100)}
      >
        {`${zoom}%`}
      </Button>
      <IconButton
        icon="zoom-in"
        label="Zoom in"
        disabled={higher === undefined}
        onClick={() => higher !== undefined && onZoomChange(higher)}
      />
      {onFit && <IconButton icon="maximize" label="Fit to canvas" onClick={onFit} />}
    </Row>
  );
}

/* ---------- Insert panel ---------- */

export interface Block {
  id: string;
  name: string;
  icon: IconName;
  /** One line on what it is, shown as the tooltip. */
  description?: string;
}

export interface BlockGroup {
  title: string;
  blocks: readonly Block[];
}

/** The drag type a block carries, so a canvas can tell it from any other drag. */
export const BLOCK_DRAG_TYPE = "application/x-weftly-block";

export interface InsertPanelProps {
  groups: readonly BlockGroup[];
  /** Called when a block is clicked or chosen with Enter. Dragging is handled by the drop target. */
  onInsert: (id: string) => void;
}

/** The blocks you can add to a page: search them, then click one or drag it onto the canvas. */
export function InsertPanel({ groups, onInsert }: InsertPanelProps) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = groups
    .map((g) => ({ ...g, blocks: g.blocks.filter((b) => b.name.toLowerCase().includes(q)) }))
    .filter((g) => g.blocks.length > 0);
  return (
    <div className="we-insert">
      <Field
        icon="search"
        placeholder="Find a block"
        aria-label="Find a block"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {shown.map((g) => (
        <section key={g.title} aria-label={g.title}>
          <div className="w-t-caps">{g.title}</div>
          <div className="grid">
            {g.blocks.map((b) => (
              // eslint-disable-next-line no-restricted-syntax -- a block in the insert grid: an icon tile you click or drag onto the page
              <button
                data-w-part="block"
                key={b.id}
                type="button"
                draggable
                title={b.description}
                onClick={() => onInsert(b.id)}
                onDragStart={(e) => {
                  e.dataTransfer.setData(BLOCK_DRAG_TYPE, b.id);
                  e.dataTransfer.effectAllowed = "copy";
                }}
              >
                <Icon name={b.icon} />
                <span>{b.name}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
      {shown.length === 0 && <p className="none">No block is called “{query.trim()}”.</p>}
    </div>
  );
}
