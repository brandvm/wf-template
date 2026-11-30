/**
 * Arrow-key movement inside a group that is a single Tab stop (tabs, segmented controls).
 * Returns the index to move to, or null when the key isn't a movement key.
 */
export function rovingIndex(key: string, current: number, count: number): number | null {
  if (count === 0) return null;
  switch (key) {
    case "Home":
      return 0;
    case "End":
      return count - 1;
    case "ArrowRight":
    case "ArrowDown":
      return (current + 1) % count;
    case "ArrowLeft":
    case "ArrowUp":
      return (current - 1 + count) % count;
    default:
      return null;
  }
}
