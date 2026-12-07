import { cx } from "../../lib/cx";

/** A path as people read it: `~` for the home folder, no trailing slash. */
export function tildePath(path: string, home?: string): string {
  const trimmed = path.length > 1 ? path.replace(/\/+$/, "") : path;
  const h = home?.replace(/\/+$/, "");
  if (h && (trimmed === h || trimmed.startsWith(`${h}/`))) return `~${trimmed.slice(h.length)}`;
  return trimmed;
}

/** A path split into its folder (with the final slash) and its last part. */
export function splitPath(path: string): { head: string; tail: string } {
  const i = path.lastIndexOf("/");
  return i < 0 || i === path.length - 1
    ? { head: "", tail: path }
    : { head: path.slice(0, i + 1), tail: path.slice(i + 1) };
}

export interface PathTextProps {
  /** The full path. Shown whole on hover. */
  path: string;
  /** The home folder, shown as `~`. */
  home?: string;
  className?: string;
}

/**
 * A file or folder path on one line. When it doesn't fit it is cut in the middle, so the last part, the name you
 * are looking for, stays in view. In the UI font: a path is a label, not code.
 */
export function PathText({ path, home, className }: PathTextProps) {
  const { head, tail } = splitPath(tildePath(path, home));
  return (
    <span className={cx("w-path", className)} title={path}>
      {head && <span className="hd">{head}</span>}
      <span className="tl">{tail}</span>
    </span>
  );
}
