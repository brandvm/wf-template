import type { CSSProperties, HTMLAttributes, LabelHTMLAttributes, ReactNode } from "react";
import { cx } from "../../lib/cx";

/** The spacing scale, in px (docs/LAYOUT.md section 11). Gaps come from here so spacing stays on it. */
export type Space = 0 | 2 | 4 | 8 | 12 | 16 | 24 | 32;
const space = (n: Space) => (n === 0 ? "0" : `var(--w-s-${n})`);

const ALIGN = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
  stretch: "stretch",
  baseline: "baseline",
} as const;
const JUSTIFY = { start: "flex-start", center: "center", end: "flex-end", between: "space-between" } as const;

export interface StackProps extends HTMLAttributes<HTMLDivElement> {
  /** The space between children. */
  gap?: Space;
  /** How children sit across the stack. They fill its width by default. */
  align?: keyof typeof ALIGN;
  /** Takes its container's full width. */
  fill?: boolean;
}

/**
 * Children one under another, with even space between them. Use it for the inside of any surface (a
 * popover, a dialog body, a panel section) so spacing never depends on where the surface is rendered.
 */
export function Stack({ gap = 8, align = "stretch", fill = false, className, style, ...rest }: StackProps) {
  return (
    <div
      className={cx("w-stack", fill && "w-fill", className)}
      style={{ gap: space(gap), alignItems: ALIGN[align], ...style } as CSSProperties}
      {...rest}
    />
  );
}

export interface RowProps extends HTMLAttributes<HTMLDivElement> {
  /** The space between children. */
  gap?: Space;
  /** How children sit across the row. Centred by default, which suits a dot or icon beside text. */
  align?: keyof typeof ALIGN;
  /** How children are spread along the row. */
  justify?: keyof typeof JUSTIFY;
  /** Let children move to a new line when they don't fit. */
  wrap?: boolean;
  /** Takes its container's full width. */
  fill?: boolean;
}

/**
 * Children side by side, with even space between them: a dot and its words, a field and its button.
 * A child with `style={{ flex: 1 }}` (or a Field, which fills by default) takes the room that is left.
 */
export function Row({
  gap = 8,
  align = "center",
  justify = "start",
  wrap = false,
  fill = false,
  className,
  style,
  ...rest
}: RowProps) {
  return (
    <div
      className={cx("w-inline", wrap && "wrap", fill && "w-fill", className)}
      style={
        {
          gap: space(gap),
          alignItems: ALIGN[align],
          justifyContent: JUSTIFY[justify],
          ...style,
        } as CSSProperties
      }
      {...rest}
    />
  );
}

export interface ClusterProps extends HTMLAttributes<HTMLDivElement> {
  /** The space between children, across and down. */
  gap?: Space;
  /** How children sit across each line. Centred by default; "stretch" makes them one height. */
  align?: keyof typeof ALIGN;
  /** Takes its container's full width. */
  fill?: boolean;
}

/** A group of controls centred on a line, wrapping to more lines when they don't fit. */
export function Cluster({
  gap = 12,
  align = "center",
  fill = false,
  className,
  style,
  ...rest
}: ClusterProps) {
  return (
    <div
      className={cx("w-cluster", fill && "w-fill", className)}
      style={{ gap: space(gap), alignItems: ALIGN[align], ...style } as CSSProperties}
      {...rest}
    />
  );
}

export interface GridProps extends HTMLAttributes<HTMLDivElement> {
  /** How many equal columns, or any grid-template-columns value. */
  columns: number | string;
  gap?: Space;
  /** Takes its container's full width. */
  fill?: boolean;
}

/** Children in equal columns: cards, tiles, a table of states. */
export function Grid({ columns, gap = 12, fill = false, className, style, ...rest }: GridProps) {
  return (
    <div
      className={cx("w-grid", fill && "w-fill", className)}
      style={
        {
          gap: space(gap),
          gridTemplateColumns: typeof columns === "number" ? `repeat(${columns}, minmax(0, 1fr))` : columns,
          ...style,
        } as CSSProperties
      }
      {...rest}
    />
  );
}

/** Empty room that grows, in a Row or a PanelHead: it pushes what comes after it to the far end. */
export function Spacer() {
  return <span className="w-spacer" aria-hidden="true" />;
}

export interface NoteProps extends HTMLAttributes<HTMLElement> {
  /** Centred under a control (the default), or from the start, for a sentence or a list beside other content. */
  align?: "center" | "start";
  /** The element: a `figcaption` under a drawing, a `p` in running text. A `div` by default. */
  as?: "div" | "p" | "figcaption";
}

/** A quiet line under a control that says what state it is in, or what the last press did. */
export function Note({ align = "center", as: Tag = "div", className, ...rest }: NoteProps) {
  return <Tag className={cx("w-note", align === "start" && "start", className)} {...rest} />;
}

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  /** The field it names: the field's id. */
  htmlFor: string;
}

/** A field's visible name above it, when a sentence of context sits between them or the field is a TextArea. */
export function Label({ className, ...rest }: LabelProps) {
  // The label is associated through htmlFor; its text comes from children.
  // eslint-disable-next-line jsx-a11y/label-has-associated-control
  return <label className={cx("w-label", className)} {...rest} />;
}

export interface CodeSnippetProps {
  /** The code: a command, a channel name, a short CSS rule. */
  children: ReactNode;
  /** A block of several lines that keeps its line breaks and scrolls sideways, instead of one inline line. */
  block?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** A short piece of code on the app's darkest surface, in mono: inline, or as a small block. */
export function CodeSnippet({ children, block = false, className, style }: CodeSnippetProps) {
  return block ? (
    <pre className={cx("w-code block", className)} style={{ margin: 0, ...style }}>
      {children}
    </pre>
  ) : (
    <code className={cx("w-code", className)} style={style}>
      {children}
    </code>
  );
}

export interface PanelProps extends HTMLAttributes<HTMLDivElement> {
  /** A free-standing panel with rounded corners, as opposed to one that fills a side of the window. */
  inset?: boolean;
}

/** A side panel: a column on the panel surface. Give it PanelHead, PanelBody and PanelFoot. */
export function Panel({ inset = false, className, ...rest }: PanelProps) {
  return <div className={cx("w-panel", inset && "inset", className)} {...rest} />;
}
export interface PanelHeadProps extends HTMLAttributes<HTMLDivElement> {
  /**
   * "panel" (the default): a panel's header row, its name and main controls on the content edge, as tall as the
   * toolbar. "section": a section's title row inside a panel, with a control at its end. "bar": a compact row of
   * small icon buttons over a list (the file tree's actions). "tabs": a panel's header row of Tabs, which are
   * boxes, so they start on the box edge rather than the content edge (the right panel's Inspect and Assistant).
   */
  variant?: "panel" | "section" | "bar" | "tabs";
}

const HEAD = {
  panel: "w-panel-head",
  section: "w-sec-head",
  bar: "w-files-head",
  tabs: "w-panel-head tabs",
} as const;

/** The top of a panel or of a section in it: its name and its controls. */
export function PanelHead({ variant = "panel", className, ...rest }: PanelHeadProps) {
  return <div className={cx(HEAD[variant], className)} {...rest} />;
}
/** The part of a panel that scrolls. */
export function PanelBody({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("w-panel-body", className)} {...rest} />;
}
/** The bottom of a panel: status lines that stay in view. */
export function PanelFoot({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("w-panel-foot", className)} {...rest} />;
}

/**
 * A box on the window's own background that clips what's inside: a whole layout (panels, a canvas, an editor)
 * shown at a smaller size, with the window's rounded corners. Give it a height for content that fills it.
 */
export function Frame({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("w-frame", className)} {...rest} />;
}

/** A raised surface, the same one popovers use, for content that sits in the page. */
export function Surface({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("w-surface", className)} {...rest} />;
}

export interface EmptyStateProps {
  /** An illustration, usually one of the Art components. */
  art?: ReactNode;
  /** What is missing: "Nothing selected". */
  title?: string;
  /** One sentence on what goes here. */
  children?: ReactNode;
  /** One button that adds it. */
  action?: ReactNode;
  className?: string;
  /** For sizing it in place: a width. */
  style?: CSSProperties;
}

/** What a screen shows when it has nothing yet: an illustration, one sentence, one button. */
export function EmptyState({ art, title, children, action, className, style }: EmptyStateProps) {
  return (
    <div className={cx("w-empty", className)} style={style}>
      {art}
      {title && <div className="w-t-head">{title}</div>}
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export interface CanvasAreaProps {
  /** The page, which fills the canvas edge to edge. */
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/** The middle of the window, below the bar: the page fills it. Nothing floats over the page. */
export function CanvasArea({ children, className, style }: CanvasAreaProps) {
  return (
    <div className={cx("w-canvas", className)} style={style}>
      <div className="w-canvas-room">{children}</div>
    </div>
  );
}
