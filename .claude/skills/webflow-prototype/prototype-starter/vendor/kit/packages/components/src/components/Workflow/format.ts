// Small formatters for the workflow components.
import { useEffect, useState } from "react";

/** "Just now", "5 min ago", "3 h ago", "Yesterday", "4 days ago", then a date. */
export function ago(iso: string, now: number): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return "";
  const s = Math.max(0, Math.round((now - then) / 1000));
  if (s < 45) return "Just now";
  const min = Math.round(s / 60);
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d === 1) return "Yesterday";
  if (d < 7) return `${d} days ago`;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(then);
}

/** The same, to follow other words: "5 min ago", "just now", "yesterday", "on 3 Nov 2026". */
export function agoPhrase(iso: string, now: number): string {
  const when = ago(iso, now);
  if (!when || when.endsWith("ago")) return when;
  return when === "Just now" || when === "Yesterday" ? when.toLowerCase() : `on ${when}`;
}

/** "1 push", "3 pushes". */
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The current time, refreshed every 30 s so "5 min ago" stays true. A fixed time (for tests) is used as is. */
export function useClock(fixed?: number): number {
  const [now, setNow] = useState(() => fixed ?? Date.now());
  useEffect(() => {
    if (fixed !== undefined) return;
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [fixed]);
  return fixed ?? now;
}
