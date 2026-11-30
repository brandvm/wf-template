/**
 * Places a floating menu at a pointer position, the way a desktop context menu opens: its top at the
 * pointer's height, to the right of the pointer, or to its left when there isn't room on the right. Near the
 * bottom of the window it moves up just enough to fit. It never leaves the window.
 */
export function placeAtPoint(el: HTMLElement, x: number, y: number, gap = 2, margin = 8): void {
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  const right = x + gap + w <= innerWidth - margin;
  const left = right ? x + gap : x - gap - w;
  el.style.left = `${Math.max(margin, Math.min(left, innerWidth - w - margin))}px`;
  el.style.top = `${Math.max(margin, Math.min(y, innerHeight - h - margin))}px`;
}
