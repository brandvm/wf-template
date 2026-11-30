import { useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../../lib/cx";
import { useControllable } from "../../lib/useControllable";
import type { IconName } from "../../icons";
import { ElementIcon, Icon } from "../Icon/Icon";
import { InlineRename } from "../InlineRename/InlineRename";

export interface TreeNode {
  id: string;
  /** The base class, shown as the row's name. */
  name: string;
  /** The HTML tag, shown on the right. It also picks the row's icon; unknown tags get the generic box. */
  tag?: string;
  /** Overrides the icon chosen from the tag, for things that aren't HTML elements. */
  icon?: IconName;
  children?: readonly TreeNode[];
}

/** Where a dragged row lands: before or after a row, or inside it as its last child. */
export type TreeDropPosition = "before" | "after" | "inside";

export interface TreeProps {
  nodes: readonly TreeNode[];
  /** The selected node's id. Pass this to control it from outside. */
  selected?: string;
  defaultSelected?: string;
  onSelect?: (id: string) => void;
  /** Ids of nodes that start collapsed. Everything else starts open. */
  defaultCollapsed?: readonly string[];
  /** The tree's name for screen readers. */
  label: string;
  /** Show each node's tag on the right. On by default; off where the icon says enough (the Layers panel). */
  tags?: boolean;
  /**
   * Turns on renaming in place: F2, Enter or a double-click on a row opens a field over its name. Called with
   * the new name when it is kept and differs from the old one.
   */
  onRename?: (id: string, name: string) => void;
  /** A row's own actions at its end: IconButtons with `size="xs"` and `reveal="hover"`. */
  actions?: (node: TreeNode) => ReactNode;
  /** A state class for a row's own look: "dim" for a hidden layer. */
  rowClassName?: (node: TreeNode) => string | undefined;
  /**
   * Turns on drag to reorder: drop on a row's top or bottom quarter to put it before or after, on its middle to put
   * it inside. Called with the dragged node, the row it was dropped on and where.
   */
  onMove?: (id: string, targetId: string, position: TreeDropPosition) => void;
  /** The keyboard's way to reorder: Option-↑ and Option-↓ move the row one place among its siblings. */
  onNudge?: (id: string, by: -1 | 1) => void;
  className?: string;
}

interface Row {
  node: TreeNode;
  depth: number;
  parent: string | null;
}

/**
 * Nested rows: the page's elements, one class per row. Rows collapse; the selected row is a blue fill. It can
 * rename in place, show actions on each row, and reorder by dragging or with Option and the arrow keys.
 */
export function Tree({
  nodes,
  selected,
  defaultSelected,
  onSelect,
  defaultCollapsed = [],
  label,
  tags = true,
  onRename,
  actions,
  rowClassName,
  onMove,
  onNudge,
  className,
}: TreeProps) {
  const [current, setCurrent] = useControllable(selected, defaultSelected ?? "", onSelect);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set(defaultCollapsed));
  const [renaming, setRenaming] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [drop, setDrop] = useState<{ id: string; position: TreeDropPosition } | null>(null);
  const root = useRef<HTMLDivElement>(null);

  // The rows that are showing, in order: a collapsed node's descendants are left out.
  const rows = useMemo(() => {
    const out: Row[] = [];
    const walk = (list: readonly TreeNode[], depth: number, parent: string | null) => {
      for (const node of list) {
        out.push({ node, depth, parent });
        if (node.children?.length && !collapsed.has(node.id)) walk(node.children, depth + 1, node.id);
      }
    };
    walk(nodes, 0, null);
    return out;
  }, [nodes, collapsed]);

  const setOpen = (id: string, open: boolean) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (open) next.delete(id);
      else next.add(id);
      return next;
    });
  const focusRow = (id: string) =>
    requestAnimationFrame(() =>
      root.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)?.focus(),
    );
  const select = (id: string) => {
    setCurrent(id);
    focusRow(id);
  };
  const endRename = (id: string) => {
    setRenaming(null);
    focusRow(id);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>, row: Row, index: number) => {
    if (renaming) return;
    const { node } = row;
    const hasChildren = !!node.children?.length;
    const open = hasChildren && !collapsed.has(node.id);
    if (onNudge && e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      onNudge(node.id, e.key === "ArrowUp" ? -1 : 1);
      return focusRow(node.id);
    }
    let target: string | undefined;
    switch (e.key) {
      case "ArrowDown":
        target = rows[index + 1]?.node.id;
        break;
      case "ArrowUp":
        target = rows[index - 1]?.node.id;
        break;
      case "Home":
        target = rows[0]?.node.id;
        break;
      case "End":
        target = rows[rows.length - 1]?.node.id;
        break;
      case "ArrowRight":
        if (hasChildren && !open) setOpen(node.id, true);
        else if (open) target = rows[index + 1]?.node.id;
        break;
      case "ArrowLeft":
        if (open) setOpen(node.id, false);
        else target = row.parent ?? undefined;
        break;
      case "F2":
        if (!onRename) return;
        setRenaming(node.id);
        break;
      case "Enter":
        // With renaming on, Enter renames, as in Finder; Space still selects.
        if (onRename) setRenaming(node.id);
        else target = node.id;
        break;
      case " ":
        target = node.id;
        break;
      default:
        return;
    }
    e.preventDefault();
    if (target) select(target);
  };

  const onDragOver = (e: DragEvent<HTMLDivElement>, id: string) => {
    if (!dragging || dragging === id) return;
    e.preventDefault();
    const r = e.currentTarget.getBoundingClientRect();
    const at = (e.clientY - r.top) / r.height;
    // The top and bottom quarters mean before and after; the middle means inside.
    setDrop({ id, position: at < 0.25 ? "before" : at > 0.75 ? "after" : "inside" });
  };
  const endDrag = () => {
    setDragging(null);
    setDrop(null);
  };

  // One Tab stop: the selected row, or the first when nothing is selected.
  const tabStop = rows.some((r) => r.node.id === current) ? current : rows[0]?.node.id;

  return (
    <div ref={root} role="tree" aria-label={label} className={cx("w-tree", className)}>
      {rows.map((row, index) => {
        const { node, depth } = row;
        const hasChildren = !!node.children?.length;
        const open = hasChildren && !collapsed.has(node.id);
        const on = node.id === current;
        const isRenaming = renaming === node.id;
        return (
          <div
            key={node.id}
            role="treeitem"
            data-id={node.id}
            tabIndex={node.id === tabStop ? 0 : -1}
            aria-selected={on}
            aria-level={depth + 1}
            aria-expanded={hasChildren ? open : undefined}
            draggable={onMove && !isRenaming ? true : undefined}
            className={cx(
              "w-row",
              on && "on",
              rowClassName?.(node),
              dragging === node.id && "drag",
              drop?.id === node.id && `drop-${drop.position}`,
            )}
            style={{ paddingLeft: `calc(var(--w-row-inset, 8px) + ${depth * 16}px)` }}
            onClick={() => setCurrent(node.id)}
            onDoubleClick={onRename ? () => setRenaming(node.id) : undefined}
            onKeyDown={(e) => onKeyDown(e, row, index)}
            onDragStart={
              onMove
                ? (e) => {
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", node.id);
                    setDragging(node.id);
                  }
                : undefined
            }
            onDragOver={onMove ? (e) => onDragOver(e, node.id) : undefined}
            onDragLeave={onMove ? () => setDrop((d) => (d?.id === node.id ? null : d)) : undefined}
            onDrop={
              onMove
                ? (e) => {
                    e.preventDefault();
                    if (dragging && drop) onMove(dragging, drop.id, drop.position);
                    endDrag();
                  }
                : undefined
            }
            onDragEnd={onMove ? endDrag : undefined}
          >
            {/* The caret is a pointer shortcut; the keyboard uses the arrow keys on the row. */}
            {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
            <span
              className="car"
              onClick={(e) => {
                if (!hasChildren) return;
                e.stopPropagation();
                setOpen(node.id, !open);
              }}
            >
              {hasChildren && <Icon name={open ? "chevron-down" : "chevron-right"} size={12} />}
            </span>
            <span className="ic">
              {node.icon ? <Icon name={node.icon} size={14} /> : <ElementIcon tag={node.tag ?? ""} />}
            </span>
            {isRenaming && onRename ? (
              <InlineRename
                defaultValue={node.name}
                label={`Rename ${node.name}`}
                onCommit={(name) => {
                  if (name !== node.name) onRename(node.id, name);
                  endRename(node.id);
                }}
                onCancel={() => endRename(node.id)}
              />
            ) : (
              <span className="nm">{node.name}</span>
            )}
            {tags && node.tag && <span className="tg">{node.tag}</span>}
            {actions?.(node)}
          </div>
        );
      })}
    </div>
  );
}
