// The data the hosting components show. These match @weftly/hosting's own types field for field, so the app
// passes its plans and deployments straight through; the library does not depend on that package.

export type HostId = "cloudflare" | "github-pages";

export type DeploymentStatus = "queued" | "building" | "ready" | "failed" | "cancelled";

/** One build or deployment, the same shape for both hosts. */
export interface Deployment {
  id: string;
  status: DeploymentStatus;
  branch: string | null;
  /** `message` is the first line only. */
  commit: { sha: string; message: string } | null;
  author: string | null;
  /** ISO 8601. */
  createdAt: string;
  durationMs: number | null;
  /** The live site or a branch preview. */
  url: string | null;
  isProduction: boolean;
  logsAvailable: boolean;
  /** The Worker version it made, for rollback. Cloudflare only. */
  versionId?: string;
  /** Serving the live site right now. */
  isLive?: boolean;
  /** A short fact when there is no commit: "Rollback: broken nav". */
  note?: string;
}

/** Where the preview stands against the live site, from commit SHAs. */
export type EnvironmentComparison = "ahead" | "matches" | "behind" | "unknown";

/** One file a setup would write. `before` is "" for a new file. */
export interface HostFileChange {
  path: string;
  before: string;
  after: string;
}

/** A step that is not a file edit: installing a package, a setting on the host. */
export interface HostSetupNote {
  kind: "install" | "setting" | "info";
  text: string;
  command?: string;
  link?: string;
}

/** Something in the project that doesn't fit the host. */
export interface HostSetupProblem {
  kind: "on-demand" | "root-link";
  path: string;
  /** 1-based. */
  line: number;
  /** The line as it is. */
  text: string;
  message: string;
  /** The line fixed. */
  fix?: string;
}

/** What the setup would do, for the review step. */
export interface HostSetupReview {
  edits: readonly HostFileChange[];
  notes: readonly HostSetupNote[];
  problems?: readonly HostSetupProblem[];
  /** Why the host can't be used at all. Apply is turned off. */
  blocked?: string;
}

/** What the details step asks for. */
export interface HostDetails {
  /** GitHub user or organisation. */
  owner: string;
  /** GitHub repository. */
  repo: string;
  /** Cloudflare Worker name. */
  workerName: string;
  /** Optional, for either host. */
  customDomain: string;
  /** Cloudflare: render some pages on request. */
  onDemand: boolean;
}
