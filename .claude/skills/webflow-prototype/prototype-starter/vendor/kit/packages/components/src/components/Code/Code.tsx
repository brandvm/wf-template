import { useEffect, useMemo, useRef } from "react";
import { cx } from "../../lib/cx";
import { Icon } from "../Icon/Icon";
import { IconButton } from "../IconButton/IconButton";
import { FileIcon } from "../Files/FileTree";

/* ---------- File tabs ---------- */

export interface FileTab {
  id: string;
  name: string;
  /** Has changes that aren't saved. */
  dirty?: boolean;
}

export interface FileTabsProps {
  tabs: readonly FileTab[];
  active: string;
  onActiveChange?: (id: string) => void;
  onClose?: (id: string) => void;
  /** The group's name for screen readers. */
  label: string;
}

/** Open files as closable tabs. A dot marks unsaved changes. */
export function FileTabs({ tabs, active, onActiveChange, onClose, label }: FileTabsProps) {
  return (
    <div className="w-ftabs" role="tablist" aria-label={label}>
      {tabs.map((t) => {
        const on = t.id === active;
        return (
          <div key={t.id} className={cx("w-ftab", on && "on")}>
            <button
              type="button"
              role="tab"
              aria-selected={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onActiveChange?.(t.id)}
              onKeyDown={(e) => {
                const i = tabs.findIndex((x) => x.id === t.id);
                const next =
                  e.key === "ArrowRight"
                    ? tabs[(i + 1) % tabs.length]
                    : e.key === "ArrowLeft"
                      ? tabs.at(i - 1)
                      : null;
                if (!next) return;
                e.preventDefault();
                onActiveChange?.(next.id);
                const buttons = e.currentTarget
                  .closest(".w-ftabs")
                  ?.querySelectorAll<HTMLElement>('[role="tab"]');
                buttons?.[tabs.indexOf(next)]?.focus();
              }}
            >
              <FileIcon name={t.name} size={12} />
              <span className="tx">{t.name}</span>
              {t.dirty && <span className="dirty" role="img" aria-label="Unsaved changes" />}
            </button>
            <IconButton
              icon="close"
              size="xs"
              reveal="hover"
              shown={on}
              className="x"
              label={`Close ${t.name}`}
              onClick={() => onClose?.(t.id)}
            />
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Code view ---------- */

export interface CodeViewProps {
  code: string;
  /** The number of the first line. */
  startLine?: number;
  /** Line numbers to mark, e.g. the lines a link points at. */
  highlight?: readonly number[];
  /** What the code is, for screen readers: a file name. */
  label?: string;
  /** Wrap long lines at the box's edge. Off by default: they scroll sideways, the line numbers staying put. */
  wrap?: boolean;
  /** Show the line numbers. On by default; off for a snippet where they'd only be noise. */
  lineNumbers?: boolean;
  className?: string;
}

/**
 * Read-only code with line numbers. Long lines scroll sideways (a scrollbar shows on hover) while the line numbers
 * stay put, or wrap at the edge with `wrap`.
 */
export function CodeView({
  code,
  startLine = 1,
  highlight = [],
  label,
  wrap = false,
  lineNumbers = true,
  className,
}: CodeViewProps) {
  const lines = code.replace(/\n$/, "").split("\n");
  return (
    <pre
      className={cx("w-codeview", wrap && "wrap", !lineNumbers && "nonum", className)}
      aria-label={label}
      // Scrollable regions must be reachable from the keyboard.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
    >
      {lines.map((line, i) => {
        const n = startLine + i;
        return (
          <span key={n} className={cx("ln", highlight.includes(n) && "hl")}>
            {lineNumbers && <i>{n}</i>}
            <span>{line || " "}</span>
          </span>
        );
      })}
    </pre>
  );
}

/* ---------- Diff view ---------- */

export interface DiffLine {
  kind: "same" | "add" | "del";
  text: string;
  /** Line number in the old text (absent for added lines). */
  before?: number;
  /** Line number in the new text (absent for removed lines). */
  after?: number;
}

/** A line-by-line diff of two texts (longest common subsequence). Meant for files of a few hundred lines. */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = before === "" ? [] : before.replace(/\n$/, "").split("\n");
  const b = after === "" ? [] : after.replace(/\n$/, "").split("\n");
  // lcs[i][j]: length of the longest common subsequence of a[i:] and b[j:].
  const lcs = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      (lcs[i] as number[])[j] =
        a[i] === b[j]
          ? ((lcs[i + 1] as number[])[j + 1] as number) + 1
          : Math.max((lcs[i + 1] as number[])[j] as number, (lcs[i] as number[])[j + 1] as number);
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      out.push({ kind: "same", text: a[i] as string, before: ++i, after: ++j });
    } else if (
      // On a tie, removals come before additions, as in every diff people are used to.
      j < b.length &&
      (i === a.length || ((lcs[i] as number[])[j + 1] as number) > ((lcs[i + 1] as number[])[j] as number))
    ) {
      out.push({ kind: "add", text: b[j] as string, after: ++j });
    } else {
      out.push({ kind: "del", text: a[i] as string, before: ++i });
    }
  }
  return out;
}

export interface DiffViewProps {
  before: string;
  after: string;
  /** Unchanged lines to keep around each change. The rest collapse to one "n unchanged lines" row. */
  context?: number;
  /** What is being compared, for screen readers: a file name. */
  label?: string;
  /** Wrap long lines. Off by default: the whole diff scrolls sideways as one block, its line numbers staying put. */
  wrap?: boolean;
}

/** What changed between two versions of a text: removed lines in red, added lines in green. */
export function DiffView({ before, after, context = 2, label, wrap = false }: DiffViewProps) {
  const rows = useMemo(() => {
    const lines = diffLines(before, after);
    // Keep a line if a change is within `context` lines of it.
    const keep = lines.map((_, i) =>
      lines.slice(Math.max(0, i - context), i + context + 1).some((l) => l.kind !== "same"),
    );
    const out: (DiffLine | { kind: "gap"; count: number })[] = [];
    for (let i = 0; i < lines.length; i++) {
      if (keep[i]) {
        out.push(lines[i] as DiffLine);
        continue;
      }
      let count = 0;
      while (i < lines.length && !keep[i]) {
        count++;
        i++;
      }
      i--;
      out.push({ kind: "gap", count });
    }
    return out;
  }, [before, after, context]);
  const added = rows.filter((r) => r.kind === "add").length;
  const removed = rows.filter((r) => r.kind === "del").length;

  return (
    <div
      className={cx("w-diff", wrap && "wrap")}
      role="group"
      aria-label={label ? `Changes to ${label}` : "Changes"}
    >
      <div className="stat">
        <b className="add">+{added}</b>
        <b className="del">−{removed}</b>
        {added === 0 && removed === 0 && <span>No changes</span>}
      </div>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <pre tabIndex={0}>
        {rows.map((r, i) =>
          r.kind === "gap" ? (
            <span key={i} className="ln gap">
              <i />
              <i />
              <span>
                {r.count} unchanged {r.count === 1 ? "line" : "lines"}
              </span>
            </span>
          ) : (
            <span key={i} className={cx("ln", r.kind)}>
              <i>{r.before ?? ""}</i>
              <i>{r.after ?? ""}</i>
              <span>
                <b aria-hidden="true">
                  {r.kind !== "same" && <Icon name={r.kind === "add" ? "plus" : "minus"} size={12} />}
                </b>
                {/* Screen readers hear "added" or "removed" in place of the sign. */}
                {r.kind !== "same" && (
                  <span className="sr">{r.kind === "add" ? "added: " : "removed: "}</span>
                )}
                {r.text || " "}
              </span>
            </span>
          ),
        )}
      </pre>
    </div>
  );
}

/* ---------- Log view ---------- */

export interface LogLine {
  text: string;
  level?: "info" | "warn" | "err";
  /** A short timestamp: "10:42:07". */
  time?: string;
}

export interface LogViewProps {
  lines: readonly LogLine[];
  /** What is logging, for screen readers: "Dev server". */
  label: string;
  /** Shown when there are no lines yet. */
  empty?: string;
  /**
   * How many lines tall it is; "fit" grows with its lines, for output inside something that limits it (a terminal
   * block with its own maximum height).
   */
  rows?: number | "fit";
  className?: string;
}

/** Output from a build or a dev server. It follows new lines unless you have scrolled up to read. */
export function LogView({ lines, label, empty = "No output yet", rows = 9, className }: LogViewProps) {
  const box = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  useEffect(() => {
    const el = box.current;
    if (el && atBottom.current) el.scrollTop = el.scrollHeight;
  }, [lines]);
  return (
    <div
      ref={box}
      role="log"
      aria-label={label}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className={cx("w-log", className)}
      // 18 px a line, plus the padding above and below.
      style={rows === "fit" ? undefined : { height: rows * 18 + 16 }}
      onScroll={(e) => {
        const el = e.currentTarget;
        atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 8;
      }}
    >
      {lines.length === 0 && <div className="none">{empty}</div>}
      {lines.map((l, i) => (
        <div key={i} className={cx("ln", l.level && l.level !== "info" && l.level)}>
          {l.time && <i>{l.time}</i>}
          <span>{l.text}</span>
        </div>
      ))}
    </div>
  );
}
