import { useMemo } from "react";
import { cx } from "../../lib/cx";
import { useControllable } from "../../lib/useControllable";
import { Button } from "../Button/Button";
import { Icon } from "../Icon/Icon";
import { EmptyState } from "../Layout/Layout";
import { Segmented } from "../Segmented/Segmented";
import { Tag } from "../Status/Status";
import { DeploymentStatusLabel } from "./DeploymentStatusLabel";
import { useNow } from "./useNow";
import { displayUrl, formatDuration, relativeTime, shortSha } from "./format";
import type { Deployment, DeploymentStatus, EnvironmentComparison } from "./types";

/** Which deployments to show. "active" is queued and building together. */
export type DeploymentFilter = "all" | "active" | "ready" | "failed" | "cancelled";

const MATCH: Record<Exclude<DeploymentFilter, "all">, readonly DeploymentStatus[]> = {
  active: ["queued", "building"],
  ready: ["ready"],
  failed: ["failed"],
  cancelled: ["cancelled"],
};

const FILTER_WORD: Record<DeploymentFilter, string> = {
  all: "",
  active: "in progress",
  ready: "ready",
  failed: "failed",
  cancelled: "cancelled",
};

export interface DeploymentsListProps {
  deployments: readonly Deployment[];
  /** Where the preview stands against Live, from compareEnvironments. "unknown" or absent hides the badge. */
  comparison?: EnvironmentComparison;
  /** The status filter. Pass this to control it from outside. */
  filter?: DeploymentFilter;
  /** The filter at first when the list manages itself. */
  defaultFilter?: DeploymentFilter;
  onFilterChange?: (filter: DeploymentFilter) => void;
  /** The open deployment, shown as selected. */
  selected?: string | null;
  /** Opens a deployment's detail. */
  onSelect?: (id: string) => void;
  /** What to do to deploy, shown when there are none: "Push to main to deploy." */
  emptyText?: string;
  /** The current time, for "5 min ago". Defaults to now. */
  now?: number;
}

const COMPARISON: Record<Exclude<EnvironmentComparison, "unknown">, [string, "warn" | "ok" | "neutral"]> = {
  ahead: ["Ahead of Live", "warn"],
  matches: ["Matches Live", "ok"],
  behind: ["Behind Live", "neutral"],
};

/**
 * Builds and deployments, newest first: status, commit, branch, who, when, how long, and where to see it.
 * A filter narrows it by status, and a badge says whether the preview is ahead of Live.
 */
export function DeploymentsList({
  deployments,
  comparison,
  filter,
  defaultFilter = "all",
  onFilterChange,
  selected,
  onSelect,
  emptyText = "Push a commit to start the first build.",
  now: fixedNow,
}: DeploymentsListProps) {
  const now = useNow(fixedNow);
  const [current, setCurrent] = useControllable(filter, defaultFilter, onFilterChange);
  const counts = useMemo(() => {
    const out = { all: deployments.length, active: 0, ready: 0, failed: 0, cancelled: 0 };
    for (const d of deployments) {
      for (const [key, statuses] of Object.entries(MATCH)) {
        if (statuses.includes(d.status)) out[key as keyof typeof MATCH]++;
      }
    }
    return out;
  }, [deployments]);
  const shown =
    current === "all" ? deployments : deployments.filter((d) => MATCH[current].includes(d.status));
  const badge = comparison && comparison !== "unknown" ? COMPARISON[comparison] : null;

  if (deployments.length === 0)
    return (
      <div className="w-deps">
        <EmptyState title="No deployments yet">{emptyText}</EmptyState>
      </div>
    );

  return (
    <div className="w-deps">
      <div className="w-deps-head">
        <Segmented<DeploymentFilter>
          label="Show"
          variant="mini"
          value={current}
          onValueChange={setCurrent}
          options={[
            { value: "all", label: "All", count: counts.all },
            { value: "active", label: "In progress", count: counts.active },
            { value: "ready", label: "Ready", count: counts.ready },
            { value: "failed", label: "Failed", count: counts.failed },
            { value: "cancelled", label: "Cancelled", count: counts.cancelled },
          ]}
        />
        <span className="sp" />
        {badge && (
          <span role="status">
            <span className="sr">Preview </span>
            <Tag tone={badge[1]} icon={comparison === "matches" ? "circle-check" : "git-compare"}>
              {badge[0]}
            </Tag>
          </span>
        )}
      </div>

      {shown.length === 0 ? (
        <EmptyState
          title={`No ${FILTER_WORD[current]} deployments`}
          action={
            <Button size="sm" onClick={() => setCurrent("all")}>
              Show all
            </Button>
          }
        />
      ) : (
        <ul className="w-deps-list" aria-label="Deployments">
          {shown.map((d) => (
            <DeploymentRow
              key={d.id}
              deployment={d}
              selected={selected === d.id}
              onSelect={onSelect}
              now={now}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function DeploymentRow({
  deployment: d,
  selected,
  onSelect,
  now,
}: {
  deployment: Deployment;
  selected: boolean;
  onSelect?: (id: string) => void;
  now: number;
}) {
  const title = d.commit?.message || d.note || "No commit message";
  const when = relativeTime(d.createdAt, now);
  const duration = formatDuration(d.durationMs);
  return (
    <li className={cx("w-dep", d.status, selected && "on")}>
      {/* eslint-disable-next-line no-restricted-syntax -- a w-dep row: status, message, author and time in two lines, a row no part covers */}
      <button
        data-w-part="deployment-row"
        type="button"
        className="go"
        aria-current={selected ? "true" : undefined}
        onClick={() => onSelect?.(d.id)}
      >
        <span className="st">
          <DeploymentStatusLabel status={d.status} />
        </span>
        <span className="what">
          <span className="l1">
            <span className="msg">{title}</span>
            {d.commit && <code className="sha">{shortSha(d.commit.sha)}</code>}
          </span>
          <span className="l2">
            {d.branch && (
              <span className="br">
                <Icon name="git-branch" size={12} />
                <code>{d.branch}</code>
              </span>
            )}
            {d.isLive ? (
              <Tag tone="ok">Live</Tag>
            ) : d.isProduction ? (
              <Tag>Production</Tag>
            ) : (
              <Tag>Preview</Tag>
            )}
            {d.author && <span>{d.author}</span>}
          </span>
        </span>
        <span className="when">
          <time dateTime={d.createdAt} title={new Date(d.createdAt).toLocaleString()}>
            {when}
          </time>
          {duration && (
            <span className="dur">
              <Icon name="history" size={12} />
              <span>
                <span className="sr">Took </span>
                {duration}
              </span>
            </span>
          )}
        </span>
      </button>
      <span className="url">
        {d.url && (
          <a href={d.url} target="_blank" rel="noreferrer" title={d.url}>
            <span>{displayUrl(d.url)}</span>
            <Icon name="external" size={12} />
          </a>
        )}
      </span>
    </li>
  );
}
