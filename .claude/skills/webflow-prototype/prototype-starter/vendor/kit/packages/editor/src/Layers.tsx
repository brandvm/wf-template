import { IconButton, Tree } from "@weftly/components";

export interface LayerNode {
  id: string;
  name: string;
  /** The HTML tag, which picks the row's icon. */
  tag?: string;
  hidden?: boolean;
  locked?: boolean;
  children?: readonly LayerNode[];
}

export type DropPosition = "before" | "after" | "inside";

/* ---------- Pure tree operations (exported so an app can reuse them for undo) ---------- */

/** Returns the tree with one node changed. */
export function updateLayer(
  nodes: readonly LayerNode[],
  id: string,
  change: (node: LayerNode) => LayerNode,
): LayerNode[] {
  return nodes.map((n) =>
    n.id === id ? change(n) : n.children ? { ...n, children: updateLayer(n.children, id, change) } : n,
  );
}

const contains = (node: LayerNode, id: string): boolean =>
  node.id === id || !!node.children?.some((c) => contains(c, id));

function find(nodes: readonly LayerNode[], id: string): LayerNode | undefined {
  for (const n of nodes) {
    if (n.id === id) return n;
    const hit = n.children && find(n.children, id);
    if (hit) return hit;
  }
  return undefined;
}

const without = (nodes: readonly LayerNode[], id: string): LayerNode[] =>
  nodes.filter((n) => n.id !== id).map((n) => (n.children ? { ...n, children: without(n.children, id) } : n));

function insert(
  nodes: readonly LayerNode[],
  targetId: string,
  position: DropPosition,
  node: LayerNode,
): LayerNode[] {
  return nodes.flatMap((n) => {
    if (n.id === targetId) {
      if (position === "inside") return [{ ...n, children: [...(n.children ?? []), node] }];
      return position === "before" ? [node, n] : [n, node];
    }
    return [n.children ? { ...n, children: insert(n.children, targetId, position, node) } : n];
  });
}

/**
 * Moves a node before, after or inside another. Returns the same tree when the move makes no sense:
 * onto itself, or into its own descendant.
 */
export function moveLayer(
  nodes: readonly LayerNode[],
  id: string,
  targetId: string,
  position: DropPosition,
): readonly LayerNode[] {
  const node = find(nodes, id);
  if (!node || id === targetId || contains(node, targetId)) return nodes;
  return insert(without(nodes, id), targetId, position, node);
}

/** Moves a node one place up or down among its siblings. */
export function nudgeLayer(nodes: readonly LayerNode[], id: string, by: -1 | 1): readonly LayerNode[] {
  const index = nodes.findIndex((n) => n.id === id);
  if (index >= 0) {
    const to = index + by;
    if (to < 0 || to >= nodes.length) return nodes;
    const next = [...nodes];
    [next[index], next[to]] = [next[to] as LayerNode, next[index] as LayerNode];
    return next;
  }
  return nodes.map((n) => (n.children ? { ...n, children: nudgeLayer(n.children, id, by) } : n));
}

/* ---------- Component ---------- */

export interface LayersProps {
  nodes: readonly LayerNode[];
  /** Called with the whole new tree after a rename, hide, lock or move. */
  onChange: (nodes: readonly LayerNode[]) => void;
  selected?: string;
  onSelect?: (id: string) => void;
  /** The tree's name for screen readers. */
  label: string;
}

/**
 * The page's layers, editable. Double-click or press F2 to rename, use the eye and the lock on each row,
 * and drag a row to move it (onto a row's middle to put it inside). From the keyboard, Alt+↑ and Alt+↓
 * move the row among its siblings. It is a Tree with renaming, row actions and reordering turned on.
 */
export function Layers({ nodes, onChange, selected, onSelect, label }: LayersProps) {
  // Rows hidden themselves, or under a hidden parent, are dimmed.
  const dim = new Set<string>();
  const walk = (list: readonly LayerNode[], under: boolean) => {
    for (const node of list) {
      if (under || node.hidden) dim.add(node.id);
      if (node.children) walk(node.children, under || !!node.hidden);
    }
  };
  walk(nodes, false);
  const toggle = (id: string, key: "locked" | "hidden") =>
    onChange(updateLayer(nodes, id, (n) => ({ ...n, [key]: !n[key] })));

  return (
    <Tree
      nodes={nodes}
      label={label}
      className="we-layers"
      tags={false}
      selected={selected ?? ""}
      onSelect={onSelect}
      rowClassName={(node) => (dim.has(node.id) ? "dim" : undefined)}
      onRename={(id, name) => onChange(updateLayer(nodes, id, (n) => ({ ...n, name })))}
      onMove={(id, target, position) => onChange(moveLayer(nodes, id, target, position))}
      onNudge={(id, by) => onChange(nudgeLayer(nodes, id, by))}
      actions={(node) => {
        const layer = find(nodes, node.id);
        const locked = !!layer?.locked;
        const hidden = !!layer?.hidden;
        return (
          <>
            <IconButton
              icon={locked ? "lock" : "lock-open"}
              size="xs"
              reveal="hover"
              shown={locked}
              pressed={locked}
              tabIndex={-1}
              label={locked ? `Unlock ${node.name}` : `Lock ${node.name}`}
              onClick={(e) => {
                e.stopPropagation();
                toggle(node.id, "locked");
              }}
            />
            <IconButton
              icon={hidden ? "eye-off" : "eye"}
              size="xs"
              reveal="hover"
              shown={hidden}
              pressed={hidden}
              tabIndex={-1}
              label={hidden ? `Show ${node.name}` : `Hide ${node.name}`}
              onClick={(e) => {
                e.stopPropagation();
                toggle(node.id, "hidden");
              }}
            />
          </>
        );
      }}
    />
  );
}
