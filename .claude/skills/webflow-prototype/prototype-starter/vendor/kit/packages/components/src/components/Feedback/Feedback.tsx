import type { CSSProperties } from "react";
import { cx } from "../../lib/cx";
import type { IconName } from "../../icons";
import { Icon } from "../Icon/Icon";

export interface StepProps {
  /** Done, running, waiting or failed. */
  state: "ok" | "run" | "wait" | "err";
  icon?: IconName;
  /** The command or stage name, in mono. */
  command: string;
  /** The stage name is words, not a command ("Download", "Set up"): in the body font, not mono. */
  plain?: boolean;
  /** What it is doing, or how it ended. */
  summary?: string;
  /** How long it took: "4 s". */
  time?: string;
}

/** One named stage of longer work. A failed step turns red and explains itself. */
export function Step({ state, icon = "git-branch", command, plain = false, summary, time }: StepProps) {
  return (
    <div className={cx("w-step", state)}>
      <span className="ic">
        <Icon name={icon} size={14} />
      </span>
      {plain ? <span className="nm">{command}</span> : <code>{command}</code>}
      <span className="sum">{summary}</span>
      <span className="st">
        {state === "run" && <Spinner />}
        {state === "ok" && <Icon name="check" size={14} />}
        {state === "err" && <Icon name="alert" size={14} />}
        {time}
      </span>
    </div>
  );
}

export interface ProgressBarProps {
  /** 0 to 100. Leave it out (or null) while the total isn't known: the bar sweeps instead of filling. */
  value?: number | null;
  /** Turns green when the bar means "done". */
  tone?: "accent" | "ok";
  /** What is progressing, for screen readers. */
  label: string;
}

// Checked against Base UI's Progress (@base-ui/react 1.9.0): role="progressbar" with aria-valuemin and max, and
// aria-valuenow only while the value is known.
/** A count out of a total, or work whose total isn't known yet. */
export function ProgressBar({ value, tone = "accent", label }: ProgressBarProps) {
  const known = value != null && Number.isFinite(value);
  const pct = known ? Math.max(0, Math.min(100, value)) : undefined;
  return (
    <div
      className={cx("w-bar", tone === "ok" && "ok", !known && "indet")}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-valuetext={known ? undefined : "Working"}
    >
      <i style={known ? { width: `${pct}%` } : undefined} />
    </div>
  );
}

/** A small turning ring, for work under a few seconds. Decorative: say what is happening in words nearby. */
export function Spinner() {
  return <span className="w-spin" aria-hidden="true" />;
}

/** Text that shimmers while something is being read. */
export function Shimmer({ children }: { children: string }) {
  return (
    <span className="w-shimmer" role="status">
      {children}
    </span>
  );
}

/** A placeholder line. Every skeleton on screen shares one sweep. */
export function Skeleton({ width = "100%" }: { width?: CSSProperties["width"] }) {
  return <i className="w-skel" style={{ width }} aria-hidden="true" />;
}
