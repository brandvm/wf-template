import { useState, type ReactNode } from "react";
import { cx } from "../../lib/cx";
import { Icon } from "../Icon/Icon";
import { List } from "../List/List";
import { Tag } from "../Status/Status";

/* ---------- Project badge ---------- */

export type ProjectKind = "webflow" | "astro";
const KIND = {
  webflow: { name: "Webflow", icon: "webflow" },
  astro: { name: "Astro", icon: "astro" },
} as const;

/** Says what a client is built with. */
export function ProjectBadge({ kind }: { kind: ProjectKind }) {
  return <Tag icon={KIND[kind].icon}>{KIND[kind].name}</Tag>;
}

/* ---------- Route list ---------- */

export interface RouteItem {
  /** The address pattern: "/blog/[slug]". */
  path: string;
  /** The file that makes it: "src/pages/blog/[slug].astro". */
  file: string;
  /** A page built ahead of time, a page rendered on request, or an endpoint that returns data. */
  kind: "static" | "server" | "endpoint";
}

export interface RouteListProps {
  routes: readonly RouteItem[];
  /** The selected route's path. Pass this to control it from outside. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (path: string) => void;
  /** The list's name for screen readers. */
  label: string;
}

const ROUTE_KIND = { static: "Static", server: "On request", endpoint: "Endpoint" } as const;

/** An Astro project's pages and endpoints. Dynamic segments like [slug] are marked. A List of routes. */
export function RouteList({ routes, value, defaultValue, onValueChange, label }: RouteListProps) {
  return (
    <List
      label={label}
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      items={routes.map((r) => ({
        id: r.path,
        name: r.path,
        title: r.file,
        className: "w-route",
        icon: r.kind === "endpoint" ? "braces" : r.path.includes("[") ? "route" : "file",
        trailing: <Tag tone={r.kind === "server" ? "accent" : "neutral"}>{ROUTE_KIND[r.kind]}</Tag>,
      }))}
    />
  );
}

/* ---------- Data table ---------- */

export interface Column<Row> {
  /** The row field this column shows, and its sort key. */
  key: keyof Row & string;
  label: string;
  align?: "left" | "right";
  /** For code-like values: slugs, IDs. */
  mono?: boolean;
  sortable?: boolean;
  /** How to draw the cell. Defaults to the field as text. */
  render?: (row: Row) => ReactNode;
}

export interface DataTableProps<Row extends { id: string }> {
  columns: readonly Column<Row>[];
  rows: readonly Row[];
  /** The table's name for screen readers. */
  label: string;
  /** Called when a row is clicked or chosen with Enter. Makes rows focusable. */
  onRowOpen?: (row: Row) => void;
  /** Shown in place of rows when there are none. */
  empty?: string;
}

/** Rows and columns: content collections, entries, anything tabular. Click a sortable heading to sort. */
export function DataTable<Row extends { id: string }>({
  columns,
  rows,
  label,
  onRowOpen,
  empty = "Nothing here yet",
}: DataTableProps<Row>) {
  const [sort, setSort] = useState<{ key: keyof Row & string; down: boolean } | null>(null);
  const sorted = sort
    ? [...rows].sort((a, b) => {
        const x = a[sort.key];
        const y = b[sort.key];
        const order =
          typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
        return sort.down ? -order : order;
      })
    : rows;

  return (
    <table className="w-table" aria-label={label}>
      <thead>
        <tr>
          {columns.map((c) => {
            const active = sort?.key === c.key;
            return (
              <th
                key={c.key}
                className={cx(c.align === "right" && "r")}
                aria-sort={active ? (sort.down ? "descending" : "ascending") : undefined}
              >
                {c.sortable ? (
                  <button
                    type="button"
                    onClick={() => setSort({ key: c.key, down: active ? !sort.down : false })}
                  >
                    {c.label}
                    <Icon
                      name={active && sort.down ? "chevron-down" : "chevron-up"}
                      size={12}
                      style={{ opacity: active ? 1 : 0 }}
                    />
                  </button>
                ) : (
                  c.label
                )}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {sorted.map((row) => (
          <tr
            key={row.id}
            tabIndex={onRowOpen ? 0 : undefined}
            className={cx(onRowOpen && "open")}
            onClick={onRowOpen && (() => onRowOpen(row))}
            onKeyDown={
              onRowOpen &&
              ((e) => {
                if (e.key === "Enter") onRowOpen(row);
              })
            }
          >
            {columns.map((c) => (
              <td key={c.key} className={cx(c.align === "right" && "r", c.mono && "mono")}>
                {c.render ? c.render(row) : String(row[c.key] ?? "")}
              </td>
            ))}
          </tr>
        ))}
        {sorted.length === 0 && (
          <tr>
            <td colSpan={columns.length} className="none">
              {empty}
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
