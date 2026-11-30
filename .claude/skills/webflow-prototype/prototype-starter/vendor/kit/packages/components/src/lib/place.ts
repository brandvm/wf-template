// Where a menu or popover opens under its trigger (docs/LAYOUT.md §11): 4 px below it, or above it when there is
// no room below. A trigger in the window's left half lines up the left edges; one in the right half, the right
// edges (Share, your avatar, the width menu). It never goes past the window's edges.

/** The space between a trigger and what it opens. */
export const POP_GAP = 4;

export type PopAlign = "start" | "end" | "auto";

export interface Placed {
  left: number;
  top: number;
  below: boolean;
}

export function placeUnder(
  r: { left: number; right: number; top: number; bottom: number },
  size: { width: number; height: number },
  align: PopAlign = "auto",
  view: { width: number; height: number } = { width: innerWidth, height: innerHeight },
  below: boolean = r.bottom + POP_GAP + size.height < view.height,
): Placed {
  const end = align === "end" || (align === "auto" && (r.left + r.right) / 2 > view.width / 2);
  const left = end ? r.right - size.width : r.left;
  return {
    left: Math.max(8, Math.min(left, view.width - size.width - 8)),
    top: below ? r.bottom + POP_GAP : Math.max(8, r.top - size.height - POP_GAP),
    below,
  };
}
