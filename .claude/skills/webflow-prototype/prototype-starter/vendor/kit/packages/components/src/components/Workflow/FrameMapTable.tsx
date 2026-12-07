import { useMemo, useState } from "react";
import { cx } from "../../lib/cx";
import { useControllable } from "../../lib/useControllable";
import { Button } from "../Button/Button";
import { WEBFLOW_BREAKPOINTS, type Breakpoint } from "../Canvas/Canvas";
import { Field } from "../Field/Field";
import { Icon } from "../Icon/Icon";
import { Select } from "../Select/Select";
import { Tag } from "../Status/Status";
import { Switch } from "../Switch/Switch";
import { count } from "./format";
import type { FigmaFrame, FrameMap } from "./types";

const NO_PAGE = "No page";

/** The breakpoint a frame of this width designs: the narrowest one at least as wide, else the widest. */
export function breakpointFor(
  width: number,
  breakpoints: readonly Breakpoint[] = WEBFLOW_BREAKPOINTS,
): Breakpoint {
  const sorted = [...breakpoints].sort((a, b) => a.width - b.width);
  return sorted.find((b) => b.width >= width) ?? (sorted[sorted.length - 1] as Breakpoint);
}

const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
const NOISE = /^(desktop|tablet|mobile|landscape|portrait|phone|frame|page|copy|v\d+|\d+(px)?)$/;

/** A page path as words: "/" is "home", "/work/case-study" is "work case study". */
export const pageWords = (path: string): string => words(path).join(" ") || "home";

/** A frame name without its breakpoint and size words: "Home — Desktop 1440" is "home". */
export const frameWords = (name: string): string =>
  words(name)
    .filter((w) => !NOISE.test(w))
    .join(" ");

/**
 * Fills in unmapped frames whose name matches a page: the whole path or its last part first ("About" is /about,
 * "Case study" is /work/case-study), then the longest page inside the name ("Blog post template" is /blog/post),
 * then the shortest page whose path contains the name. Mapped frames are left alone.
 */
export function autoMap(
  frames: readonly FigmaFrame[],
  pages: readonly string[],
  current: FrameMap,
): { map: FrameMap; matched: number } {
  const out: Record<string, string | null> = { ...current };
  let matched = 0;
  const named = pages.map((p) => ({
    path: p,
    w: pageWords(p),
    last: words(p.split("/").filter(Boolean).pop() ?? "").join(" ") || "home",
  }));
  for (const f of frames) {
    if (current[f.id]) continue;
    const name = frameWords(f.name);
    if (!name) continue;
    const padded = ` ${name} `;
    const exact = named.find((p) => p.w === name) ?? named.find((p) => p.last === name);
    const inside = named
      .filter((p) => padded.includes(` ${p.w} `))
      .sort((a, b) => b.w.length - a.w.length)[0];
    const around = named
      .filter((p) => ` ${p.w} `.includes(padded))
      .sort((a, b) => a.w.length - b.w.length)[0];
    const hit = exact ?? inside ?? around;
    if (hit) {
      out[f.id] = hit.path;
      matched++;
    }
  }
  return { map: out, matched };
}

export interface FrameMapTableProps {
  /** The Figma file's top-level frames. */
  frames: readonly FigmaFrame[];
  /** The site's page paths: "/", "/about". */
  pages: readonly string[];
  /** Which page each frame shows, by frame id. Pass this to control it from outside. */
  value?: FrameMap;
  /** The mapping at first, when the table manages it itself. */
  defaultValue?: FrameMap;
  onValueChange?: (map: FrameMap) => void;
  /** The site's breakpoints, to say which one each frame designs. Webflow's by default. */
  breakpoints?: readonly Breakpoint[];
}

/**
 * Which Figma frame is which page, at which breakpoint, as a table. Pick a page per frame, or Auto-map by name.
 * Search, and "Show only unmapped", narrow it; two frames on one page at one breakpoint are flagged.
 */
export function FrameMapTable({
  frames,
  pages,
  value,
  defaultValue = {},
  onValueChange,
  breakpoints = WEBFLOW_BREAKPOINTS,
}: FrameMapTableProps) {
  const [map, setMap] = useControllable(value, defaultValue, onValueChange);
  const [query, setQuery] = useState("");
  const [onlyUnmapped, setOnlyUnmapped] = useState(false);
  const [note, setNote] = useState("");

  const rows = useMemo(
    () => frames.map((f) => ({ frame: f, page: map[f.id] ?? null, bp: breakpointFor(f.width, breakpoints) })),
    [frames, map, breakpoints],
  );
  /** Frames that share a page and breakpoint with another, and the other frame's name. */
  const clashes = useMemo(() => {
    const first = new Map<string, FigmaFrame>();
    const out = new Map<string, string>();
    for (const r of rows) {
      if (!r.page) continue;
      const key = `${r.page}@${r.bp.width}`;
      const other = first.get(key);
      if (!other) {
        first.set(key, r.frame);
        continue;
      }
      out.set(r.frame.id, other.name);
      if (!out.has(other.id)) out.set(other.id, r.frame.name);
    }
    return out;
  }, [rows]);

  const mapped = rows.filter((r) => r.page).length;
  const q = query.trim().toLowerCase();
  const shown = rows.filter(
    (r) =>
      (!onlyUnmapped || !r.page) &&
      (!q || r.frame.name.toLowerCase().includes(q) || (r.page ?? "").toLowerCase().includes(q)),
  );

  const setPage = (id: string, page: string) => {
    setNote("");
    setMap({ ...map, [id]: page === NO_PAGE ? null : page });
  };
  const runAuto = () => {
    const { map: next, matched } = autoMap(frames, pages, map);
    if (matched) setMap(next);
    setNote(
      matched
        ? `Mapped ${count(matched, "frame")} by name.`
        : "No unmapped frame has a name that matches a page.",
    );
  };

  return (
    <div className="w-wf-map">
      <div className="w-wf-map-head">
        <div className="srch">
          <Field
            icon="search"
            placeholder="Find a frame or page"
            aria-label="Find a frame or page"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <span className="w-wf-switch">
          <Switch label="Show only unmapped" checked={onlyUnmapped} onCheckedChange={setOnlyUnmapped} />
          <span aria-hidden="true">Show only unmapped</span>
        </span>
        <span className="sp" />
        <Button icon="wand-sparkles" disabled={mapped === frames.length} onClick={runAuto}>
          Auto-map
        </Button>
      </div>
      <div className="w-wf-map-sum">
        <span>
          {mapped} of {count(frames.length, "frame")} mapped
        </span>
        <span role="status" className="w-t-muted">
          {note}
        </span>
      </div>
      <table className="w-table w-wf-map-table" aria-label="Figma frames and pages">
        <thead>
          <tr>
            <th>Figma frame</th>
            <th>Page</th>
            <th>Breakpoint</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {shown.length === 0 && (
            <tr>
              <td className="none" colSpan={4}>
                {onlyUnmapped && !q ? "Every frame has a page." : "No frames match."}
              </td>
            </tr>
          )}
          {shown.map(({ frame: f, page, bp }) => {
            const clash = clashes.get(f.id);
            return (
              <tr key={f.id} className={cx(!page && "unmapped")}>
                <td>
                  <span className="fr">
                    <Icon name="frame" size={14} />
                    <span className="nm">{f.name}</span>
                    <span className="sz">
                      {f.width} × {f.height}
                    </span>
                  </span>
                </td>
                <td>
                  <Select
                    label={`Page for ${f.name}`}
                    options={[NO_PAGE, ...pages]}
                    value={page ?? NO_PAGE}
                    onValueChange={(p) => setPage(f.id, p)}
                  />
                </td>
                <td>
                  <span className="bp">
                    <Icon name={bp.icon} size={14} />
                    <span>{bp.name}</span>
                  </span>
                </td>
                <td>
                  {clash ? (
                    <Tag tone="err" icon="circle-alert">{`Same page as ${clash}`}</Tag>
                  ) : page ? (
                    <Tag tone="ok" icon="check">
                      Mapped
                    </Tag>
                  ) : (
                    <Tag tone="warn" icon="triangle-alert">
                      Unmapped
                    </Tag>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
