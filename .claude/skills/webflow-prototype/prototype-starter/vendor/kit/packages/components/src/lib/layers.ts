import { useLayoutEffect, useSyncExternalStore } from "react";

// Floating layers (menus, popovers, dialogs) are drawn at the end of <body>, in the order they open. A layer
// opened from inside another, such as a Select's menu or a confirm dialog inside a popover, comes after it, and a
// click in it is not a click outside the one underneath.

/** True when `target` is inside `own`, or inside a floating layer opened after it. */
export function insideLayer(own: HTMLElement | null, target: Node): boolean {
  if (!own) return false;
  if (own.contains(target)) return true;
  // A menu or popover (.w-pop) or a dialog (.w-scrim) opened from inside this one, such as a confirm dialog.
  const layer = (target instanceof Element ? target : target.parentElement)?.closest(".w-pop, .w-scrim");
  return !!layer && !!(own.compareDocumentPosition(layer) & Node.DOCUMENT_POSITION_FOLLOWING);
}

/* ---------- Which layers are open ---------- */
// The shell needs to know when anything floats over the page: a native view (Electron's live preview) is drawn above
// all HTML, so it must step aside while a menu, popover or dialog is open. Every floating layer counts itself here.

let openLayers = 0;
const listeners = new Set<(count: number) => void>();

function setOpenLayers(next: number) {
  openLayers = next;
  for (const l of listeners) l(openLayers);
}

/** How many floating layers are open right now. */
export function openLayerCount(): number {
  return openLayers;
}

/** Calls `listener` with the count whenever a layer opens or closes. Returns a function that stops listening. */
export function onLayersChange(listener: (count: number) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Counts the calling component as an open layer while it is mounted (and `active`). It counts before the layer
 * first paints, so whatever must step aside can do so in the same frame.
 */
export function useLayer(active = true): void {
  useLayoutEffect(() => {
    if (!active) return;
    setOpenLayers(openLayers + 1);
    return () => setOpenLayers(openLayers - 1);
  }, [active]);
}

/** True while any floating layer is open. */
export function useAnyLayerOpen(): boolean {
  return useSyncExternalStore(
    (onChange) => onLayersChange(onChange),
    () => openLayers > 0,
    () => false,
  );
}
