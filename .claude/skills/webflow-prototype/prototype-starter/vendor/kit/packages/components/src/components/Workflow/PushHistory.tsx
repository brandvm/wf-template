import { useRef, useState, type KeyboardEvent } from "react";
import { cx } from "../../lib/cx";
import { useControllable } from "../../lib/useControllable";
import type { IconName } from "../../icons";
import { Button } from "../Button/Button";
import { Disclosure } from "../Disclosure/Disclosure";
import { Icon } from "../Icon/Icon";
import { EmptyState } from "../Layout/Layout";
import { Dialog } from "../Overlays/Overlays";
import { Modal } from "../Shell/Shell";
import { Tag } from "../Status/Status";
import { ago, agoPhrase, count, useClock } from "./format";
import type { Push, PushFile } from "./types";

export interface PushHistoryProps {
  /** The pushes, newest first. */
  pushes: readonly Push[];
  /** The id of the push the client link shows now. */
  current: string;
  /** Puts a push back on the client link. A returned promise shows progress; a rejection shows its message. */
  onRestore: (push: Push) => void | Promise<void>;
  /** The open row. Pass this to control it from outside. */
  open?: string | null;
  /** The row open at first when the list manages itself. */
  defaultOpen?: string | null;
  onOpenChange?: (id: string | null) => void;
  /** The current time, for "5 min ago". Defaults to now. */
  now?: number;
}

/**
 * The files that change when the client link moves from `currentId` to `targetId`: every file touched by the
 * pushes in between, once each, newest first.
 */
export interface RestoreChange {
  path: string;
  /** What restoring does to the file: it changes back, comes back (added), or goes (removed). */
  effect: "changes" | "added" | "removed";
}

export function restoreChanges(
  pushes: readonly Push[],
  currentId: string,
  targetId: string,
): RestoreChange[] {
  const c = pushes.findIndex((p) => p.id === currentId);
  const t = pushes.findIndex((p) => p.id === targetId);
  if (c < 0 || t < 0 || c === t) return [];
  // Pushes are newest first. The pushes between the two are the ones restoring undoes or replays.
  const between = pushes.slice(Math.min(c, t), Math.max(c, t));
  const older = t > c;
  const paths = [...new Set(between.flatMap((p) => p.files.map((f) => f.path)))];
  return paths.map((path) => {
    const touches = between.filter((p) => p.files.some((f) => f.path === path));
    if (older) {
      // Going back: the first change after the target decides. A file added since then goes; one removed
      // since then comes back.
      const first = touches[touches.length - 1]?.files.find((f) => f.path === path)?.change;
      return { path, effect: first === "added" ? "removed" : first === "removed" ? "added" : "changes" };
    }
    // Going forward: the target's own latest change decides.
    const last = touches[0]?.files.find((f) => f.path === path)?.change;
    return { path, effect: last === "added" ? "added" : last === "removed" ? "removed" : "changes" };
  });
}

const EFFECT: Record<RestoreChange["effect"], [IconName, string]> = {
  changes: ["file-diff", "changes back"],
  added: ["file-plus", "comes back"],
  removed: ["trash-2", "is removed"],
};

const CHANGE: Record<PushFile["change"], [IconName, string]> = {
  added: ["file-plus", "Added"],
  changed: ["file-diff", "Changed"],
  removed: ["trash-2", "Removed"],
};

/**
 * Every push to the client link: when (and who, when given), what and how many files. Open a push to see its files and put it
 * back on the client link with "Restore this version", which asks first and says which files will change.
 */
export function PushHistory({
  pushes,
  current,
  onRestore,
  open,
  defaultOpen = null,
  onOpenChange,
  now: fixedNow,
}: PushHistoryProps) {
  const now = useClock(fixedNow);
  const [openId, setOpenId] = useControllable(open, defaultOpen, onOpenChange);
  const [asking, setAsking] = useState<Push | null>(null);
  const list = useRef<HTMLUListElement>(null);

  if (pushes.length === 0)
    return (
      <div className="w-wf-pushes">
        <EmptyState title="No pushes yet">
          Saves show up here once they are pushed to the client link.
        </EmptyState>
      </div>
    );

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const heads = [...(list.current?.querySelectorAll<HTMLButtonElement>(".w-wf-push > .hd") ?? [])];
    const i = heads.indexOf(e.currentTarget);
    const next =
      e.key === "ArrowDown"
        ? Math.min(i + 1, heads.length - 1)
        : e.key === "ArrowUp"
          ? Math.max(i - 1, 0)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? heads.length - 1
              : null;
    if (next === null) return;
    e.preventDefault();
    heads[next]?.focus();
  };

  return (
    <div className="w-wf-pushes">
      <ul ref={list} aria-label="Push history">
        {pushes.map((p) => (
          <PushRow
            key={p.id}
            push={p}
            isCurrent={p.id === current}
            open={openId === p.id}
            onToggle={() => setOpenId(openId === p.id ? null : p.id)}
            onAskRestore={() => setAsking(p)}
            onKeyDown={onKeyDown}
            now={now}
          />
        ))}
      </ul>
      {asking && (
        <RestoreConfirm
          push={asking}
          files={restoreChanges(pushes, current, asking.id)}
          older={pushes.indexOf(asking) > pushes.findIndex((p) => p.id === current)}
          when={agoPhrase(asking.at, now)}
          onRestore={onRestore}
          onClose={() => setAsking(null)}
        />
      )}
    </div>
  );
}

function PushRow({
  push: p,
  isCurrent,
  open,
  onToggle,
  onAskRestore,
  onKeyDown,
  now,
}: {
  push: Push;
  isCurrent: boolean;
  open: boolean;
  onToggle: () => void;
  onAskRestore: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void;
  now: number;
}) {
  return (
    <Disclosure
      as="li"
      className={cx("w-wf-push", isCurrent && "cur")}
      open={open}
      onOpenChange={onToggle}
      headProps={{ onKeyDown }}
      summary={
        <>
          <span className="what">
            <span className="l1">
              <span className="msg">{p.message || "No message"}</span>
              {isCurrent && (
                <Tag tone="ok" icon="circle-check">
                  On the client link
                </Tag>
              )}
            </span>
            <span className="l2">
              {p.author && <span>{p.author}</span>}
              <time dateTime={p.at} title={new Date(p.at).toLocaleString()}>
                {ago(p.at, now)}
              </time>
              <span>{count(p.files.length, "file")}</span>
            </span>
          </span>
          <code className="sha">{p.sha.slice(0, 7)}</code>
        </>
      }
    >
      <ul className="w-wf-files" aria-label={`Files in ${p.sha.slice(0, 7)}`}>
        {p.files.map((f) => (
          <li key={f.path} className={f.change}>
            <Icon name={CHANGE[f.change][0]} size={14} />
            <code>{f.path}</code>
            <span className="ch">{CHANGE[f.change][1]}</span>
          </li>
        ))}
      </ul>
      {!isCurrent && (
        <div className="acts">
          <Button size="sm" icon="rotate-ccw" onClick={onAskRestore}>
            Restore this version
          </Button>
        </div>
      )}
    </Disclosure>
  );
}

function RestoreConfirm({
  push,
  files,
  older,
  when,
  onRestore,
  onClose,
}: {
  push: Push;
  files: readonly RestoreChange[];
  older: boolean;
  when: string;
  onRestore: (push: Push) => void | Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shown = files.slice(0, 8);
  const restore = async () => {
    setBusy(true);
    setError(null);
    try {
      await onRestore(push);
      onClose();
    } catch (err) {
      setError((err as Error).message || "The restore didn't go through.");
      setBusy(false);
    }
  };
  return (
    <Modal onClose={onClose} dismissOnBackdrop={!busy}>
      <Dialog
        title={`Restore “${push.message || push.sha.slice(0, 7)}”?`}
        text={`The client link goes back to ${push.sha.slice(0, 7)}, pushed ${push.author ? `by ${push.author} ` : ""}${when}. Newer pushes stay in the history, so you can restore them later.`}
        onClose={onClose}
        actions={
          <>
            <Button variant="ghost" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button variant="primary" loading={busy} onClick={restore}>
              Restore
            </Button>
          </>
        }
      >
        <span className="w-t-label">
          {files.length === 0
            ? "No files change."
            : files.length === 1
              ? `1 file ${older ? "goes back to how it was then" : "moves forward to this push"}:`
              : `${count(files.length, "file")} ${older ? "go back to how they were then" : "move forward to this push"}:`}
          {files.some((f) => f.effect === "removed") &&
            ` ${count(files.filter((f) => f.effect === "removed").length, "file")} added since then will be removed.`}
        </span>
        {files.length > 0 && (
          <ul className="w-wf-files" aria-label="Files that change">
            {shown.map(({ path, effect }) => (
              <li key={path}>
                <Icon name={EFFECT[effect][0]} size={14} />
                <code>{path}</code>
                <span className="w-t-hint">{EFFECT[effect][1]}</span>
              </li>
            ))}
            {files.length > shown.length && (
              <li className="more">And {count(files.length - shown.length, "more file")}</li>
            )}
          </ul>
        )}
        {error && (
          <span className="w-wf-err" role="alert">
            {error}
          </span>
        )}
      </Dialog>
    </Modal>
  );
}
