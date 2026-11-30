import { cx } from "../../lib/cx";
import type { ReactNode } from "react";
import type { IconName } from "../../icons";
import { Icon } from "../Icon/Icon";
import { PanelHead } from "../Layout/Layout";

export interface SectionProps {
  /** Its title. Leave it out for a section that is a single row, such as a link to somewhere else. */
  title?: string;
  /** An optional control beside the title. */
  right?: ReactNode;
  children: ReactNode;
}

/** A titled section of a panel. */
export function Section({ title, right, children }: SectionProps) {
  return (
    <div className="w-sec">
      {(title || right) && (
        <PanelHead variant="section">
          {title && <span className="w-t-label">{title}</span>}
          {right}
        </PanelHead>
      )}
      {children}
    </div>
  );
}

/** A label and its value. The value is plain content, or a pair of small labelled numbers. */
export interface KeyValueRow {
  label: string;
  value: ReactNode | { pair: readonly (readonly [label: string, value: string])[] };
}

const isPair = (v: KeyValueRow["value"]): v is { pair: readonly (readonly [string, string])[] } =>
  typeof v === "object" && v !== null && "pair" in v;

/**
 * Read-only facts about the selected element. Values are in Inter; mono is for code only. `plain` drops the
 * value's fill, for facts that sit among real fields (in a dialog) and must not look editable.
 */
export function KeyValues({ rows, plain = false }: { rows: readonly KeyValueRow[]; plain?: boolean }) {
  return (
    <div className={cx("w-kv", plain && "plain")}>
      {rows.flatMap(({ label, value }) => [
        <span key={`${label}-k`}>{label}</span>,
        isPair(value) ? (
          <div key={`${label}-v`} className="pair">
            {value.pair.map(([l, v]) => (
              <span key={l} className="w-num">
                <i>{l}</i>
                {v}
              </span>
            ))}
          </div>
        ) : (
          <b key={`${label}-v`}>{value}</b>
        ),
      ])}
    </div>
  );
}

export interface SwatchProps {
  color: string;
  /** Makes it a small button that opens a colour editor: the swatch at the start of a colour field. */
  onClick?: () => void;
  /** The button's name for screen readers: "Pick Background". Only with onClick. */
  label?: string;
  /** Whether what the button opens is open. Only with onClick. */
  expanded?: boolean;
}

/** A colour chip to put before a colour value; with onClick, the button that opens its picker. */
export function Swatch({ color, onClick, label, expanded }: SwatchProps) {
  const chip = <span className="w-swatch" style={{ background: color }} />;
  if (!onClick) return chip;
  return (
    <button
      type="button"
      data-w-part="swatch"
      className="w-swatch-btn"
      aria-label={label}
      aria-expanded={expanded}
      onClick={onClick}
    >
      {chip}
    </button>
  );
}

export interface SrcLinkProps {
  /** The file, relative to src/ (or to the project). */
  file: string;
  /** The line it points at; leave it out for the whole file. */
  line?: number;
  /** Opens the file at that line in the editor. */
  onOpen?: () => void;
  /**
   * "neutral" (the default): a full-width row among an element's facts. "accent": a small blue link inside a
   * sentence, as the assistant writes one.
   */
  tone?: "neutral" | "accent";
  /** In place of the file icon: the file's own type icon. */
  icon?: ReactNode;
}

/** Where something is in your source: a file and line that open the editor there. */
export function SrcLink({ file, line, onOpen, tone = "neutral", icon }: SrcLinkProps) {
  return (
    <button type="button" className={cx("w-src", tone === "accent" && "accent")} onClick={onOpen}>
      {icon ?? <Icon name="file" size={12} />}
      <span className="path">
        {file}
        {line !== undefined && <i>:{line}</i>}
      </span>
    </button>
  );
}

export interface LinkRowProps {
  children: string;
  /** A quiet value before the chevron: "18 of 24 pages". */
  hint?: string;
  icon?: IconName;
  onClick?: () => void;
}

/** A full-width row that goes somewhere. */
export function LinkRow({ children, hint, icon = "chevron-right", onClick }: LinkRowProps) {
  return (
    <button type="button" className="w-linkrow" onClick={onClick}>
      <span>{children}</span>
      <span>
        {hint}
        <Icon name={icon} size={12} />
      </span>
    </button>
  );
}

type Sides = readonly [top: number, right: number, bottom: number, left: number];
const SIDES = ["t", "r", "b", "l"] as const;
const SIDE_NAMES = ["top", "right", "bottom", "left"] as const;

export interface BoxModelProps {
  /** Top, right, bottom, left, in px. */
  margin?: Sides;
  padding?: Sides;
  /** The content size: "1200 × 508". */
  size: string;
  /**
   * Numbers you can change: type one, or use ↑ and ↓ (Shift for 10). Padding never goes below 0. Needs
   * `onChange`.
   */
  editable?: boolean;
  /** Called with both rings after a number changes. */
  onChange?: (next: { margin: Sides; padding: Sides }) => void;
  /** Its name for screen readers, when editable: "Spacing". */
  label?: string;
}

/** Margin, padding and content size, nested. Zeros are dimmed. Editable, each number is a field. */
export function BoxModel({
  margin = [0, 0, 0, 0],
  padding = [0, 0, 0, 0],
  size,
  editable = false,
  onChange,
  label = "Spacing",
}: BoxModelProps) {
  const numbers = (kind: "margin" | "padding", sides: Sides) =>
    SIDES.map((pos, i) => {
      const n = sides[i] ?? 0;
      if (!editable)
        return (
          <span key={pos} className={`n ${pos}${n ? "" : " z"}`}>
            {n}
          </span>
        );
      const set = (next: number) => {
        const value = kind === "padding" ? Math.max(0, next) : next;
        const changed = sides.map((v, j) => (j === i ? value : v)) as unknown as Sides;
        onChange?.(kind === "margin" ? { margin: changed, padding } : { margin, padding: changed });
      };
      return (
        <input
          key={pos}
          className={cx("n", pos, n === 0 && "z")}
          inputMode="numeric"
          aria-label={`${kind} ${SIDE_NAMES[i]}`}
          value={n}
          onChange={(e) => {
            const parsed = Number(e.target.value);
            if (Number.isFinite(parsed)) set(Math.round(parsed));
          }}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => {
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
            set(n + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1));
          }}
        />
      );
    });
  return (
    <div
      className={cx("w-box", editable && "editable")}
      role={editable ? "group" : undefined}
      aria-label={editable ? label : undefined}
    >
      <span className="lab">Margin</span>
      {numbers("margin", margin)}
      <div className="b2">
        <span className="lab">Padding</span>
        {numbers("padding", padding)}
        <div className="b3">{size}</div>
      </div>
    </div>
  );
}
