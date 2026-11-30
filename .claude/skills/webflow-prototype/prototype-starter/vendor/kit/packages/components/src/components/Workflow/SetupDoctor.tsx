import { useEffect, useId, useRef, useState } from "react";
import { cx } from "../../lib/cx";
import { Button } from "../Button/Button";
import { Disclosure } from "../Disclosure/Disclosure";
import { ProgressBar, Spinner } from "../Feedback/Feedback";
import { Icon } from "../Icon/Icon";
import { CodeSnippet } from "../Layout/Layout";
import { WithTooltip } from "../Overlays/Overlays";
import { Tag } from "../Status/Status";
import type { SetupCheck } from "./types";

export interface SetupDoctorProps {
  /** The checks, in the order to do them. */
  checks: readonly SetupCheck[];
  /** Fixes a check in place, for checks with a `fixLabel`: opens the sign-in, picks the folder. */
  onFix?: (id: string) => void;
  /** Runs one check again. */
  onRetry?: (id: string) => void;
  /** Runs every check again. Shows "Check again". */
  onCheckAll?: () => void;
  /** Runs every check again when the window comes back into focus, after you ran a fix in Terminal. */
  recheckOnFocus?: boolean;
  /** Copies a fix command. The clipboard by default. */
  onCopy?: (text: string) => void | Promise<void>;
}

const WORD: Record<SetupCheck["state"], string> = {
  waiting: "Not checked yet",
  checking: "Checking",
  ok: "Done",
  problem: "Needs a fix",
};

/**
 * Checks what Weftly needs on this Mac, one step at a time: each shows checking, done, or the problem with its
 * fix, a command to copy, and Fix or Try again. The first problem opens by itself.
 */
export function SetupDoctor({
  checks,
  onFix,
  onRetry,
  onCheckAll,
  recheckOnFocus = false,
  onCopy,
}: SetupDoctorProps) {
  const [chosen, setChosen] = useState<string | null | undefined>(undefined);
  const required = checks.filter((c) => !c.optional);
  const done = required.filter((c) => c.state === "ok").length;
  const busy = checks.some((c) => c.state === "checking");
  const problems = checks.filter((c) => c.state === "problem");
  // The open problem: the one you chose while it is still a problem, else the first required one.
  const open =
    chosen !== undefined && (chosen === null || problems.some((c) => c.id === chosen))
      ? chosen
      : ((problems.find((c) => !c.optional) ?? problems[0])?.id ?? null);
  const ready = required.length > 0 && done === required.length;

  const needed = problems.length > 0 && !busy;
  const latest = useRef({ onCheckAll, needed });
  useEffect(() => {
    latest.current = { onCheckAll, needed };
  }, [onCheckAll, needed]);
  useEffect(() => {
    if (!recheckOnFocus) return;
    const onFocus = () => {
      if (latest.current.needed) latest.current.onCheckAll?.();
    };
    addEventListener("focus", onFocus);
    return () => removeEventListener("focus", onFocus);
  }, [recheckOnFocus]);

  return (
    <div className="w-wf-doctor">
      <div className="w-wf-doctor-head">
        <span className="w-t-head">Setup</span>
        <span className="w-sr" role="status">
          {done} of {required.length} done
        </span>
        <span className="sp" />
        {onCheckAll && (
          <Button size="sm" variant="ghost" icon="refresh-cw" disabled={busy} onClick={onCheckAll}>
            Check again
          </Button>
        )}
      </div>
      <ProgressBar
        value={required.length ? (done / required.length) * 100 : 0}
        tone={ready ? "ok" : "accent"}
        label="Setup"
      />
      {ready && (
        <div className="w-wf-ready">
          <Icon name="circle-check" size={14} />
          <span>This Mac is ready.{problems.length ? " The rest is optional." : ""}</span>
        </div>
      )}
      <ol className="w-wf-checks" aria-label="Setup checks">
        {checks.map((c, i) => (
          <CheckRow
            key={c.id}
            check={c}
            n={i + 1}
            open={open === c.id}
            onToggle={() => setChosen(open === c.id ? null : c.id)}
            onFix={onFix}
            onRetry={onRetry}
            onCopy={onCopy}
          />
        ))}
      </ol>
    </div>
  );
}

function CheckRow({
  check: c,
  n,
  open,
  onToggle,
  onFix,
  onRetry,
  onCopy,
}: {
  check: SetupCheck;
  n: number;
  open: boolean;
  onToggle: () => void;
  onFix?: (id: string) => void;
  onRetry?: (id: string) => void;
  onCopy?: (text: string) => void | Promise<void>;
}) {
  const [copied, setCopied] = useState(false);
  const hintId = useId();
  const problem = c.state === "problem";
  const mark = (
    <span className="mk" aria-hidden="true">
      {c.state === "checking" ? (
        <Spinner />
      ) : c.state === "ok" ? (
        <Icon name="check" size={12} />
      ) : problem ? (
        <Icon name="alert" size={12} />
      ) : (
        n
      )}
    </span>
  );
  const status = (
    <>
      <span className="sr">{`: ${WORD[c.state]}. `}</span>
      {c.state === "ok" && c.detail && <span className="dt">{c.detail}</span>}
      {c.state === "checking" && <span className="dt">Checking</span>}
      {problem && (
        <Tag tone={c.optional ? "neutral" : "err"}>
          {c.optional ? "Optional" : (c.detail ?? "Needs a fix")}
        </Tag>
      )}
      {c.state === "waiting" && c.optional && <Tag>Optional</Tag>}
    </>
  );

  const copy = async () => {
    if (!c.command) return;
    try {
      if (onCopy) await onCopy(c.command);
      else await navigator.clipboard.writeText(c.command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Disclosure
      as="li"
      className={cx("w-wf-check", c.state)}
      chevron="end"
      open={open}
      onOpenChange={onToggle}
      summary={
        <>
          {mark}
          <span className="nm">
            {c.icon && <Icon name={c.icon} size={14} />}
            {c.label}
          </span>
          {status}
        </>
      }
    >
      {problem ? (
        <>
          {c.optional && c.detail && <p className="what">{c.detail}</p>}
          {c.fix && <p>{c.fix}</p>}
          {c.command && (
            <>
              <div className="cmd">
                <CodeSnippet>{c.command}</CodeSnippet>
                <WithTooltip text="Paste in Terminal" keys={["enter"]}>
                  <Button size="sm" icon={copied ? "check" : "copy"} aria-describedby={hintId} onClick={copy}>
                    {copied ? "Copied" : "Copy"}
                  </Button>
                </WithTooltip>
                <span id={hintId} className="w-sr">
                  Paste it in Terminal and press Return, then try again.
                </span>
              </div>
            </>
          )}
          <div className="acts">
            {c.fixLabel && onFix && (
              <Button size="sm" variant="primary" onClick={() => onFix(c.id)}>
                {c.fixLabel}
              </Button>
            )}
            {onRetry && (
              <Button size="sm" icon="refresh-cw" onClick={() => onRetry(c.id)}>
                Try again
              </Button>
            )}
          </div>
        </>
      ) : undefined}
    </Disclosure>
  );
}
