import { useEffect, useRef, useState } from "react";
import { cx } from "../../lib/cx";
import type { IconName } from "../../icons";
import { Button } from "../Button/Button";
import { Spinner } from "../Feedback/Feedback";
import { Icon } from "../Icon/Icon";
import { IconButton } from "../IconButton/IconButton";
import { Tag } from "../Status/Status";
import { agoPhrase, count, useClock } from "./format";
import type { QueuedSave } from "./types";

export interface OfflineQueueProps {
  /** Whether the Mac can reach GitHub. */
  online: boolean;
  /** The saves waiting to be pushed, oldest first. */
  items: readonly QueuedSave[];
  /** Tries one failed push again. */
  onRetry?: (id: string) => void;
  /** Tries every failed push again. Shown when more than one has failed. */
  onRetryAll?: () => void;
  /** Drops a push from the queue, after asking. The saved files are not touched. */
  onDiscard?: (id: string) => void;
  /** What one item is called, singular and plural. */
  noun?: readonly [string, string];
  /** The current time, for "5 min ago". Defaults to now. */
  now?: number;
}

interface Status {
  tone: "neutral" | "ok" | "warn" | "err";
  icon: IconName | "spin";
  text: string;
}

/** What the queue is doing, in one line. */
export function queueStatus(
  online: boolean,
  items: readonly QueuedSave[],
  noun: readonly [string, string],
): Status {
  const n = items.length;
  const many = (k: number) => count(k, noun[0], noun[1]);
  // Offline is said by the Offline tag beside it; this says only how many wait.
  if (!online) return { tone: n ? "warn" : "neutral", icon: "cloud-off", text: n ? `${n} waiting` : "" };
  const sending = items.filter((i) => i.state === "sending").length;
  const failed = items.filter((i) => i.state === "failed").length;
  if (sending) return { tone: "neutral", icon: "spin", text: `Sending, ${n} left` };
  if (failed) return { tone: "err", icon: "circle-alert", text: `${many(failed)} couldn't be sent` };
  if (n) return { tone: "neutral", icon: "hourglass", text: `${many(n)} waiting to send` };
  return { tone: "ok", icon: "circle-check", text: `All ${noun[1]} sent` };
}

const STATE: Record<QueuedSave["state"], string> = {
  waiting: "Waiting",
  sending: "Sending",
  failed: "Failed",
};

/**
 * Pushes saved while offline wait here and go out when the connection is back. Shows what is waiting, what
 * failed and why, with Retry and Discard for each.
 */
export function OfflineQueue({
  online,
  items,
  onRetry,
  onRetryAll,
  onDiscard,
  noun = ["push", "pushes"],
  now: fixedNow,
}: OfflineQueueProps) {
  const now = useClock(fixedNow);
  const status = queueStatus(online, items, noun);
  const failed = items.filter((i) => i.state === "failed").length;
  return (
    <div className={cx("w-wf-queue", !online && "offline")}>
      <div className="w-wf-queue-head">
        <Tag tone={online ? "ok" : "warn"} icon={online ? "cloud" : "cloud-off"}>
          {online ? "Online" : "Offline"}
        </Tag>
        <span className={cx("st", status.tone)} role="status">
          {!online ? (
            status.text && <Tag>{status.text}</Tag>
          ) : (
            <>
              {status.icon === "spin" ? <Spinner /> : <Icon name={status.icon} size={14} />}
              <span>{status.text}</span>
            </>
          )}
        </span>
        <span className="sp" />
        {online && failed > 1 && onRetryAll && (
          <Button size="sm" icon="refresh-cw" onClick={onRetryAll}>
            Retry all
          </Button>
        )}
      </div>
      {items.length > 0 && (
        <ul className="w-wf-queue-list" aria-label={`Waiting ${noun[1]}`}>
          {items.map((item) => (
            <QueueRow
              key={item.id}
              item={item}
              online={online}
              noun={noun[0]}
              onRetry={onRetry}
              onDiscard={onDiscard}
              now={now}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function QueueRow({
  item,
  online,
  noun,
  onRetry,
  onDiscard,
  now,
}: {
  item: QueuedSave;
  online: boolean;
  noun: string;
  onRetry?: (id: string) => void;
  onDiscard?: (id: string) => void;
  now: number;
}) {
  const [asking, setAsking] = useState(false);
  const keep = useRef<HTMLButtonElement>(null);
  const trash = useRef<HTMLButtonElement>(null);
  const wasAsking = useRef(false);
  useEffect(() => {
    if (asking) keep.current?.focus();
    else if (wasAsking.current) trash.current?.focus();
    wasAsking.current = asking;
  }, [asking]);

  const icon: IconName = item.state === "failed" ? "circle-alert" : "hourglass";
  return (
    <li className={cx("w-wf-qi", item.state)}>
      <span className="ic">{item.state === "sending" ? <Spinner /> : <Icon name={icon} size={14} />}</span>
      <span className="what">
        <span className="msg">{item.message}</span>
        <span className="meta">
          <span>{STATE[item.state]}</span>
          <span>{count(item.files, "file")}</span>
          <time dateTime={item.at}>Saved {agoPhrase(item.at, now)}</time>
        </span>
        {item.state === "failed" && item.error && <span className="err">{item.error}</span>}
      </span>
      <span className="acts">
        {asking ? (
          <>
            <span className="q">Discard this {noun}?</span>
            <Button ref={keep} size="sm" variant="ghost" onClick={() => setAsking(false)}>
              Keep
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                setAsking(false);
                onDiscard?.(item.id);
              }}
            >
              Discard
            </Button>
          </>
        ) : (
          <>
            {item.state === "failed" && onRetry && (
              <IconButton
                icon="refresh-cw"
                size="sm"
                label={`Retry “${item.message}”`}
                disabled={!online}
                title={online ? `Retry “${item.message}”` : "Retry when you're back online"}
                onClick={() => onRetry(item.id)}
              />
            )}
            {onDiscard && (
              <IconButton
                ref={trash}
                icon="trash-2"
                size="sm"
                label={`Discard “${item.message}”`}
                disabled={item.state === "sending"}
                onClick={() => setAsking(true)}
              />
            )}
          </>
        )}
      </span>
    </li>
  );
}
