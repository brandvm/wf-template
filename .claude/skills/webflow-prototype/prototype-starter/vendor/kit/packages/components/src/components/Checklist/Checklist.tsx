// A client's checklist: an item's kind (who closes it), its state, and the row that shows both with its words, a
// tick and a Run button for a check. Weftly's Checklist lens is built from these (docs/PLAN-CHECKLIST.md §3, §4).
import type { ReactNode, Ref } from "react";
import { cx } from "../../lib/cx";
import type { IconName } from "../../icons";
import { Checkbox } from "../Checkbox/Checkbox";
import { Spinner } from "../Feedback/Feedback";
import { Icon } from "../Icon/Icon";
import { IconButton } from "../IconButton/IconButton";
import { WithTooltip } from "../Overlays/Overlays";
import { Tag, type Tone } from "../Status/Status";

/** Who closes an item: you ([Person]), Claude ([Claude]), a check ([Claude checks]) or the client ([Ask client]). */
export type ChecklistKind = "person" | "claude" | "check" | "ask";

/**
 * Where an item stands: to do; done; not needed (skipped, or the client said no); an ask nobody has asked yet;
 * asked and waiting; failing (a check failed); to review (a scheduled check finished and waits for you).
 */
export type ChecklistState = "todo" | "done" | "skipped" | "ask" | "waiting" | "failing" | "review";

/** Each kind's mark and its name. */
export const CHECKLIST_KINDS: Record<ChecklistKind, { icon: IconName; label: string }> = {
  person: { icon: "user", label: "Yours" },
  claude: { icon: "claude", label: "Claude's" },
  check: { icon: "shield-check", label: "A check" },
  ask: { icon: "message-circle-question", label: "Ask the client" },
};

/** Each state's words and tone. To do has none: an open item says nothing. */
export const CHECKLIST_STATES: Record<ChecklistState, { label: string; tone: Tone } | null> = {
  todo: null,
  done: { label: "Done", tone: "ok" },
  skipped: { label: "Not needed", tone: "neutral" },
  ask: { label: "Ask", tone: "warn" },
  waiting: { label: "Waiting", tone: "warn" },
  failing: { label: "Failing", tone: "err" },
  review: { label: "To review", tone: "accent" },
};

/** An item's kind as a 14 px mark, named in its tooltip and to screen readers. */
export function KindMark({ kind }: { kind: ChecklistKind }) {
  const { icon, label } = CHECKLIST_KINDS[kind];
  return (
    <WithTooltip text={label}>
      <span className={cx("w-cl-kind", kind)} role="img" aria-label={label}>
        <Icon name={icon} size={14} />
      </span>
    </WithTooltip>
  );
}

/** An item's state as a tag: nothing for To do. Words and tone, never colour alone. */
export function StateTag({ state }: { state: ChecklistState }) {
  const s = CHECKLIST_STATES[state];
  return s ? <Tag tone={s.tone}>{s.label}</Tag> : null;
}

export interface ChecklistRowProps {
  kind: ChecklistKind;
  state: ChecklistState;
  /** The item's words. One line: cut with an ellipsis, the whole text in its tooltip. */
  text: string;
  /** A quiet second line: the last run ("Passed · 3 Dec"), or who ticked it. */
  meta?: string;
  /** The row whose detail shows beside the list. */
  selected?: boolean;
  /** Called when the words are pressed: show the item's detail. */
  onSelect?: () => void;
  /**
   * Ticks or unticks it. Left out, the tick is shown but can't be changed (an ask waits for its answer first, and a
   * check run waits for review).
   */
  onToggle?: (done: boolean) => void;
  /** A check's Run button: running shows a spinner in its place. */
  run?: { onRun: () => void; running?: boolean; label?: string };
  /** Anything else at the row's end, after the state: an Accept button. */
  trailing?: ReactNode;
  className?: string;
  ref?: Ref<HTMLDivElement>;
}

/**
 * One checklist item: its tick, its kind, its words (a button that shows its detail), its state and, for a check,
 * Run. A single-line row; the meta line under the words is the only second line, and it is cut too.
 */
export function ChecklistRow({
  kind,
  state,
  text,
  meta,
  selected = false,
  onSelect,
  onToggle,
  run,
  trailing,
  className,
  ref,
}: ChecklistRowProps) {
  const done = state === "done";
  return (
    <div
      ref={ref}
      role="listitem"
      className={cx("w-cl-row", selected && "on", meta && "meta", state, className)}
      data-state={state}
    >
      <Checkbox
        label={done ? `Untick: ${text}` : `Tick: ${text}`}
        checked={done}
        disabled={!onToggle}
        onCheckedChange={(on) => onToggle?.(on)}
      />
      <KindMark kind={kind} />
      {/* eslint-disable-next-line no-restricted-syntax -- the item's words are the row's own button, a row primitive as List's and Tree's rows are */}
      <button
        type="button"
        className="w-cl-text"
        aria-current={selected ? "true" : undefined}
        title={text}
        onClick={onSelect}
      >
        <span className="nm">{text}</span>
        {meta && <small>{meta}</small>}
      </button>
      <StateTag state={state} />
      {trailing}
      {run &&
        (run.running ? (
          <span className="w-cl-running" role="status" aria-label={`Running: ${text}`}>
            <Spinner />
          </span>
        ) : (
          <IconButton icon="play" size="sm" label={run.label ?? `Run: ${text}`} onClick={run.onRun} />
        ))}
    </div>
  );
}

export interface ChecklistGroupProps {
  /** The group's heading: "Pre-launch QA · Content". */
  title: string;
  /** Its count, quiet on the right: "4 of 9". */
  count?: string;
  /** Its own action at the heading's end: Run all checks. */
  action?: ReactNode;
  /** ChecklistRows. */
  children: ReactNode;
}

/** A heading over a group of ChecklistRows, with its count, and the rows as one list. */
export function ChecklistGroup({ title, count, action, children }: ChecklistGroupProps) {
  return (
    <section className="w-cl-group" aria-label={title}>
      <div className="w-cl-head">
        <span className="nm" title={title}>
          {title}
        </span>
        {count && <span className="ct">{count}</span>}
        {action}
      </div>
      <div role="list" aria-label={title} className="w-cl-list">
        {children}
      </div>
    </section>
  );
}
