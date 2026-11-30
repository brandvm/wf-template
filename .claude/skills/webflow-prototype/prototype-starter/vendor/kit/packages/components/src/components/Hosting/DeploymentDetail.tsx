import { useState } from "react";
import type { IconName } from "../../icons";
import { Button } from "../Button/Button";
import { LogView, type LogLine } from "../Code/Code";
import { Icon } from "../Icon/Icon";
import { IconButton } from "../IconButton/IconButton";
import { Dialog, WithTooltip } from "../Overlays/Overlays";
import { Modal } from "../Shell/Shell";
import { Tag } from "../Status/Status";
import { DeploymentStatusLabel } from "./DeploymentStatusLabel";
import { useNow } from "./useNow";
import { displayUrl, formatDuration, relativeTime, shortSha } from "./format";
import type { Deployment } from "./types";

export interface DeploymentDetailProps {
  deployment: Deployment;
  /** The build log, as it arrives. */
  log: readonly LogLine[];
  /** The log is still being fetched. */
  logLoading?: boolean;
  /**
   * More places to look. Short: a mark and a word (`{ icon: "cloudflare", label: "Dashboard" }`), with `name` saying
   * in full where it goes ("Open the Cloudflare dashboard"), for screen readers and as its tooltip.
   */
  links?: readonly DeploymentLink[];
  /** Goes back to the list. Shows a back button when given. */
  onBack?: () => void;
  /** Rolls Live back to this deployment, after the confirm. Shows Rollback when given. */
  onRollback?: (deployment: Deployment) => void | Promise<void>;
  /** What rolling back does, for the confirm. Usually RollbackPlan.summary from @weftly/hosting. */
  rollbackSummary?: string;
  /** Builds the same commit again. Shows Redeploy when given. */
  onRedeploy?: (deployment: Deployment) => void | Promise<void>;
  /** The current time, for "5 min ago". Defaults to now. */
  now?: number;
}

/** A place to look beyond the log: the run on GitHub, the Worker in Cloudflare. */
export interface DeploymentLink {
  label: string;
  href: string;
  /** Before the label: the host's mark. */
  icon?: IconName;
  /** Where it goes in full, when the label alone doesn't say: its accessible name and tooltip. */
  name?: string;
}

/** One deployment: its status and links, its build log, and Rollback and Redeploy. Rollback asks first. */
export function DeploymentDetail({
  deployment: d,
  log,
  logLoading = false,
  links = [],
  onBack,
  onRollback,
  rollbackSummary,
  onRedeploy,
  now: fixedNow,
}: DeploymentDetailProps) {
  const now = useNow(fixedNow);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState<"rollback" | "redeploy" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const title = d.commit?.message || d.note || "No commit message";
  const finished = d.status === "ready" || d.status === "failed" || d.status === "cancelled";
  const canRollback = d.status === "ready" && !d.isLive && d.isProduction;
  const duration = formatDuration(d.durationMs);

  const run = async (kind: "rollback" | "redeploy", action: () => void | Promise<void>) => {
    setBusy(kind);
    setError(null);
    try {
      await action();
      if (kind === "rollback") setConfirming(false);
    } catch (err) {
      setError((err as Error).message || "That didn't work. Try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="w-depdetail">
      <div className="w-depdetail-top">
        {onBack && <IconButton icon="chevron-left" label="All deployments" onClick={onBack} />}
        <DeploymentStatusLabel status={d.status} />
        {d.isLive ? <Tag tone="ok">Live</Tag> : d.isProduction ? <Tag>Production</Tag> : <Tag>Preview</Tag>}
        <span className="sp" />
        {onRedeploy && (
          <Button
            icon="refresh-cw"
            disabled={!finished}
            loading={busy === "redeploy"}
            onClick={() => run("redeploy", () => onRedeploy(d))}
          >
            Redeploy
          </Button>
        )}
        {onRollback && (
          <Button
            icon="rotate-ccw"
            disabled={!canRollback}
            title={
              d.isLive
                ? "This is what's live"
                : !d.isProduction
                  ? "Previews can't go live by rollback"
                  : d.status !== "ready"
                    ? "Only a ready deployment can go live"
                    : undefined
            }
            onClick={() => {
              setError(null);
              setConfirming(true);
            }}
          >
            Rollback
          </Button>
        )}
      </div>

      <div className="w-depdetail-head">
        <h3 className="w-t-head">{title}</h3>
        <div className="meta">
          {d.branch && (
            <span>
              <Icon name="git-branch" size={12} />
              <code>{d.branch}</code>
            </span>
          )}
          {d.commit && (
            <span>
              <Icon name="git-commit" size={12} />
              <code>{shortSha(d.commit.sha)}</code>
            </span>
          )}
          {d.author && (
            <span>
              <Icon name="user" size={12} />
              {d.author}
            </span>
          )}
          <span>
            <time dateTime={d.createdAt}>{relativeTime(d.createdAt, now)}</time>
          </span>
          {duration && (
            <span>
              <Icon name="history" size={12} />
              <span>
                <span className="sr">Took </span>
                {duration}
              </span>
            </span>
          )}
        </div>
        {(d.url || links.length > 0) && (
          <div className="links">
            {d.url && (
              <a href={d.url} target="_blank" rel="noreferrer">
                <Icon name="globe" size={12} />
                <span>{displayUrl(d.url)}</span>
                <Icon name="external" size={12} />
              </a>
            )}
            {links.map((l) => {
              const link = (
                <a key={l.href} href={l.href} target="_blank" rel="noreferrer" aria-label={l.name}>
                  {l.icon && <Icon name={l.icon} size={12} />}
                  <span>{l.label}</span>
                  <Icon name="external" size={12} />
                </a>
              );
              return l.name ? (
                <WithTooltip key={l.href} text={l.name}>
                  {link}
                </WithTooltip>
              ) : (
                link
              );
            })}
          </div>
        )}
        {error && !confirming && (
          <div className="w-depdetail-err" role="alert">
            {error}
          </div>
        )}
      </div>

      <LogView
        label="Build log"
        lines={log}
        rows={14}
        empty={
          logLoading
            ? "Loading the log"
            : !d.logsAvailable
              ? d.status === "queued"
                ? "The build hasn't started yet."
                : "The host no longer keeps this log. Logs are kept for 90 days."
              : "No output yet"
        }
      />

      {confirming && onRollback && (
        <Modal onClose={() => busy || setConfirming(false)} dismissOnBackdrop={!busy}>
          <Dialog
            title="Roll back Live to this deployment?"
            text={
              rollbackSummary ??
              `Live will serve ${d.commit ? shortSha(d.commit.sha) : "this deployment"} again. Newer deployments stay in the list, so you can go forward later.`
            }
            onClose={() => busy || setConfirming(false)}
            actions={
              <>
                <Button variant="ghost" disabled={!!busy} onClick={() => setConfirming(false)}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  loading={busy === "rollback"}
                  onClick={() => run("rollback", () => onRollback(d))}
                >
                  Roll back
                </Button>
              </>
            }
          >
            <div className="w-depconfirm">
              <DeploymentStatusLabel status={d.status} />
              <span className="msg">{title}</span>
              {d.commit && <code>{shortSha(d.commit.sha)}</code>}
            </div>
            {error && (
              <div className="w-depdetail-err" role="alert">
                {error}
              </div>
            )}
          </Dialog>
        </Modal>
      )}
    </div>
  );
}
