import { useId, useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../../lib/cx";
import type { IconName } from "../../icons";
import { Button } from "../Button/Button";
import { Disclosure } from "../Disclosure/Disclosure";
import { DiffView } from "../Code/Code";
import { Field } from "../Field/Field";
import { FileIcon } from "../Files/FileTree";
import { Icon } from "../Icon/Icon";
import { InputGroup } from "../InputGroup/InputGroup";
import { CodeSnippet } from "../Layout/Layout";
import { WithTooltip } from "../Overlays/Overlays";
import { Tag } from "../Status/Status";
import { Switch } from "../Switch/Switch";
import { useControllable } from "../../lib/useControllable";
import { HostPicker, HOSTS } from "./HostPicker";
import type {
  HostDetails,
  HostFileChange,
  HostId,
  HostSetupNote,
  HostSetupProblem,
  HostSetupReview,
} from "./types";

export type HostSetupStep = "host" | "details" | "review";
const STEPS: readonly { id: HostSetupStep; name: string }[] = [
  { id: "host", name: "Host" },
  { id: "details", name: "Details" },
  { id: "review", name: "Review" },
];

const EMPTY: HostDetails = { owner: "", repo: "", workerName: "", customDomain: "", onDemand: false };

export type HostDetailErrors = Partial<Record<keyof HostDetails, string | null>>;

export interface HostSetupProps {
  /** Works out what setting up would change. Usually planGitHubPages or planCloudflare from @weftly/hosting. */
  review: (host: HostId, details: HostDetails) => HostSetupReview;
  /** Writes the changes. Nothing is written by this component. A returned promise shows progress. */
  onApply: (host: HostId, details: HostDetails, review: HostSetupReview) => void | Promise<void>;
  /** Closes the setup. Shows a Cancel button when given. */
  onCancel?: () => void;
  /** Checks the details beyond "required", such as checkDomain and checkWorkerName. */
  validate?: (host: HostId, details: HostDetails) => HostDetailErrors;
  /** The chosen host. Pass this to control it from outside. */
  host?: HostId | null;
  /** The host chosen at first when the setup manages itself. */
  defaultHost?: HostId | null;
  onHostChange?: (host: HostId) => void;
  /** The current step. Pass this to control it from outside. */
  step?: HostSetupStep;
  /** The step shown first when the setup manages itself. */
  defaultStep?: HostSetupStep;
  onStepChange?: (step: HostSetupStep) => void;
  /** Starting details, such as the owner and repo read from the git remote. */
  defaultDetails?: Partial<HostDetails>;
  /** Hosts that can't take this project, with the reason. */
  unavailable?: Partial<Record<HostId, string>>;
  /** The account's workers.dev subdomain, to show the Worker's address. */
  workersSubdomain?: string;
}

const domainOf = (d: string) =>
  d
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");

/** Where the site will be, from the details so far. */
function siteAddress(host: HostId, d: HostDetails, workersSubdomain?: string): string | null {
  const domain = domainOf(d.customDomain);
  if (domain) return `https://${domain}/`;
  if (host === "github-pages") {
    const owner = d.owner.trim().toLowerCase();
    if (!owner) return null;
    const user = `${owner}.github.io`;
    const repo = d.repo.trim();
    if (!repo) return null;
    return repo.toLowerCase() === user ? `https://${user}/` : `https://${user}/${repo}/`;
  }
  const name = d.workerName.trim();
  if (!name) return null;
  return workersSubdomain ? `https://${name}.${workersSubdomain}.workers.dev/` : null;
}

/** What the custom domain falls back to when it is left empty, for its placeholder. */
function defaultDomain(host: HostId, d: HostDetails, workersSubdomain?: string): string {
  if (host === "github-pages") {
    const owner = d.owner.trim().toLowerCase();
    return owner ? `${owner}.github.io` : "github.io";
  }
  const name = d.workerName.trim();
  return name && workersSubdomain ? `${name}.${workersSubdomain}.workers.dev` : "workers.dev";
}

const WORKER_NAME = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;
const workerNameBad = (name: string) => !!name.trim() && !WORKER_NAME.test(name.trim());

function required(host: HostId, d: HostDetails): HostDetailErrors {
  if (host === "github-pages")
    return {
      owner: d.owner.trim() ? null : "Enter the GitHub user or organisation",
      repo: d.repo.trim() ? null : "Enter the repository name",
    };
  return {
    workerName: !d.workerName.trim()
      ? "Give the Worker a name"
      : workerNameBad(d.workerName)
        ? "Use lowercase letters, numbers and dashes"
        : null,
  };
}

/**
 * Sets up hosting in three steps: pick the host, fill in its details, then review every file change as a diff,
 * with anything in the project that doesn't fit. Apply hands the changes to the app; nothing is written here.
 */
export function HostSetup({
  review,
  onApply,
  onCancel,
  validate,
  host: hostProp,
  defaultHost = null,
  onHostChange,
  step: stepProp,
  defaultStep = "host",
  onStepChange,
  defaultDetails,
  unavailable,
  workersSubdomain,
}: HostSetupProps) {
  const [host, setHost] = useControllable<HostId | null>(
    hostProp,
    defaultHost,
    (h) => h && onHostChange?.(h),
  );
  const [step, setStep] = useControllable(stepProp, defaultStep, onStepChange);
  const [details, setDetails] = useState<HostDetails>({ ...EMPTY, ...defaultDetails });
  const [tried, setTried] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const uid = useId();
  const index = STEPS.findIndex((s) => s.id === step);

  const errors = useMemo<HostDetailErrors>(() => {
    if (!host) return {};
    const own = validate?.(host, details) ?? {};
    const base = required(host, details);
    const out: HostDetailErrors = { ...own };
    for (const [k, v] of Object.entries(base)) if (v) out[k as keyof HostDetails] = v;
    return out;
  }, [host, details, validate]);
  const valid = Object.values(errors).every((e) => !e);

  const result = useMemo((): { review: HostSetupReview } | { error: string } | null => {
    if (step !== "review" || !host) return null;
    try {
      return { review: review(host, details) };
    } catch (err) {
      return { error: (err as Error).message };
    }
  }, [step, host, details, review]);

  const go = (next: HostSetupStep) => {
    setApplyError(null);
    setStep(next);
  };
  const update = (patch: Partial<HostDetails>) => setDetails((d) => ({ ...d, ...patch }));

  const onContinue = () => {
    if (step === "host" && host) go("details");
    else if (step === "details") {
      setTried(true);
      if (valid) go("review");
    }
  };

  const apply = async () => {
    if (!host || !result || !("review" in result)) return;
    setApplying(true);
    setApplyError(null);
    try {
      await onApply(host, details, result.review);
    } catch (err) {
      setApplyError((err as Error).message || "The changes couldn't be written");
    } finally {
      setApplying(false);
    }
  };

  const canApply = !!result && "review" in result && !result.review.blocked && result.review.edits.length > 0;
  const hostName = HOSTS.find((h) => h.id === host)?.name ?? "";

  return (
    <div className="w-hostsetup">
      <ol className="w-steps" aria-label="Setup steps">
        {STEPS.map((s, i) => (
          <li key={s.id} className={cx(i === index && "on", i < index && "done")}>
            {/* eslint-disable-next-line no-restricted-syntax -- a w-steps step: its number or tick and name, a row no part covers */}
            <button
              data-w-part="step"
              type="button"
              className="go"
              aria-current={i === index ? "step" : undefined}
              disabled={i > index}
              onClick={() => go(s.id)}
            >
              <span className="n">{i < index ? <Icon name="check" size={12} /> : i + 1}</span>
              <span>{s.name}</span>
            </button>
          </li>
        ))}
      </ol>

      <div className="w-hostsetup-body">
        {step === "host" && (
          <HostPicker
            value={host}
            onValueChange={setHost}
            unavailable={unavailable}
            label="Where to host the site"
          />
        )}

        {step === "details" && host && (
          <div className="w-hostform">
            {host === "github-pages" ? (
              <>
                <FormRow onEnter={onContinue} label="Owner" error={tried ? errors.owner : null}>
                  {(props) => (
                    <InputGroup
                      {...props}
                      label="Owner"
                      icon="github"
                      prefix="github.com/"
                      value={details.owner}
                      placeholder="ada"
                      autoComplete="off"
                      onChange={(e) => update({ owner: e.target.value })}
                    />
                  )}
                </FormRow>
                <FormRow onEnter={onContinue} label="Repository" error={tried ? errors.repo : null}>
                  {(props) => (
                    <Field
                      {...props}
                      value={details.repo}
                      placeholder="portfolio"
                      autoComplete="off"
                      onChange={(e) => update({ repo: e.target.value })}
                    />
                  )}
                </FormRow>
              </>
            ) : (
              <>
                <FormRow
                  onEnter={onContinue}
                  label="Worker name"
                  // A name it can't take says so as you type; a missing one only once you try to continue.
                  error={tried || workerNameBad(details.workerName) ? errors.workerName : null}
                >
                  {(props) => (
                    <Field
                      {...props}
                      mono
                      value={details.workerName}
                      placeholder="my-site"
                      autoComplete="off"
                      onChange={(e) => update({ workerName: e.target.value })}
                    />
                  )}
                </FormRow>
                <div className="w-hostrow inline">
                  <span className="tx">
                    <span className="w-t-label">Render pages on request</span>
                    <Explained id={`${uid}-ondemand`} text={ON_DEMAND}>
                      <Icon name="info" size={14} />
                    </Explained>
                  </span>
                  <Switch
                    label="Render pages on request"
                    aria-describedby={`${uid}-ondemand`}
                    checked={details.onDemand}
                    onCheckedChange={(onDemand) => update({ onDemand })}
                  />
                </div>
              </>
            )}
            <FormRow
              onEnter={onContinue}
              label="Custom domain"
              optional
              error={tried ? errors.customDomain : null}
            >
              {(props) => (
                <Field
                  {...props}
                  value={details.customDomain}
                  placeholder={defaultDomain(host, details, workersSubdomain)}
                  autoComplete="off"
                  onChange={(e) => update({ customDomain: e.target.value })}
                />
              )}
            </FormRow>
            <SiteAddress url={siteAddress(host, details, workersSubdomain)} />
          </div>
        )}

        {step === "review" && result && "error" in result && (
          <div className="w-hostbox err" role="alert">
            <Icon name="circle-alert" size={14} />
            <span>{result.error}</span>
          </div>
        )}
        {step === "review" && result && "review" in result && (
          <Review review={result.review} host={host} hostName={hostName} />
        )}
      </div>

      <div className="w-hostsetup-foot">
        {applyError && (
          <span className="w-hostsetup-err" role="alert">
            {applyError}
          </span>
        )}
        <span className="sp" />
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        {index > 0 && <Button onClick={() => go(STEPS[index - 1]?.id ?? "host")}>Back</Button>}
        {step === "review" ? (
          <Button variant="primary" disabled={!canApply} loading={applying} onClick={apply}>
            {result && "review" in result && result.review.edits.length
              ? `Apply ${result.review.edits.length} ${result.review.edits.length === 1 ? "change" : "changes"}`
              : "Apply"}
          </Button>
        ) : (
          <Button
            variant="primary"
            disabled={step === "host" && !host}
            onClick={() => onContinue()}
            iconRight="chevron-right"
          >
            Continue
          </Button>
        )}
      </div>
    </div>
  );
}

/* ---------- Pieces ---------- */

interface FieldWiring {
  "aria-labelledby": string;
  onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void;
  error?: string;
}

function FormRow({
  label,
  optional = false,
  error,
  onEnter,
  children,
}: {
  label: string;
  optional?: boolean;
  error?: string | null;
  onEnter: () => void;
  children: (props: FieldWiring) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="w-hostrow">
      <span id={`${id}-l`} className="w-t-label">
        {label}
        {optional && <span className="w-t-muted"> (optional)</span>}
      </span>
      {children({
        "aria-labelledby": `${id}-l`,
        // Enter in a field continues, as it would in a form.
        onKeyDown: (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onEnter();
          }
        },
        ...(error ? { error } : {}),
      })}
    </div>
  );
}

function SiteAddress({ url }: { url: string | null }) {
  if (!url) return null;
  return (
    <div className="w-hostaddr">
      <Icon name="globe" size={14} />
      <b>
        <span className="sr">Your site will be at </span>
        {url}
      </b>
    </div>
  );
}

const ON_DEMAND =
  "For forms, logins and API routes. Adds the Cloudflare adapter. Leave off for a static site.";

/** A setting is made on the host, so it carries the host's mark. */
const noteIcon = (kind: HostSetupNote["kind"], host: HostId | null): IconName =>
  kind === "install"
    ? "package"
    : kind === "setting"
      ? host === "github-pages"
        ? "github"
        : host === "cloudflare"
          ? "cloudflare"
          : "settings-2"
      : "info";

/**
 * A mark or tag with its sentence as a tooltip on pointer rest. The sentence is also in the page, out of sight, with
 * this id, so the control it explains can point aria-describedby at it.
 */
function Explained({ id, text, children }: { id?: string; text: string; children: ReactNode }) {
  return (
    <>
      <WithTooltip text={text} wide>
        {children}
      </WithTooltip>
      <span id={id} className="sr">
        {text}
      </span>
    </>
  );
}

function Review({
  review,
  host,
  hostName,
}: {
  review: HostSetupReview;
  host: HostId | null;
  hostName: string;
}) {
  const onDemand = (review.problems ?? []).filter((p) => p.kind === "on-demand");
  const links = (review.problems ?? []).filter((p) => p.kind === "root-link");
  return (
    <div className="w-hostreview">
      {review.blocked && (
        <div className="w-hostbox err" role="alert">
          <Icon name="circle-alert" size={14} />
          <span className="tx-col">
            <b>{hostName} can't host this project</b>
            <span>{review.blocked}</span>
            {onDemand.length > 0 && (
              <ul className="w-hostlocs">
                {onDemand.map((p) => (
                  <li key={`${p.path}:${p.line}`}>
                    <code>
                      {p.path}:{p.line}
                    </code>
                    <span>{p.message}</span>
                  </li>
                ))}
              </ul>
            )}
          </span>
        </div>
      )}

      {!review.blocked && (
        <section className="w-hostsec" aria-label="File changes">
          <div className="w-hostsec-head">
            <span className="w-t-label">Files</span>
            <span className="w-t-muted">
              {review.edits.length === 0
                ? "Nothing to change"
                : `${review.edits.length} ${review.edits.length === 1 ? "file" : "files"} to write`}
            </span>
          </div>
          {review.edits.map((edit) => (
            <FileChange key={edit.path} edit={edit} />
          ))}
        </section>
      )}

      {!review.blocked && links.length > 0 && (
        <section className="w-hostsec" aria-label="Links to fix">
          <div className="w-hostsec-head">
            <span className="w-t-label">Links to fix</span>
            <Explained text="These links start at the domain root, so they will miss the site's base path. Each one has a fix.">
              <Tag
                tone="warn"
                icon="triangle-alert"
              >{`${links.length} ${links.length === 1 ? "link" : "links"}`}</Tag>
            </Explained>
          </div>
          {links.map((p) => (
            <LinkProblem key={`${p.path}:${p.line}`} problem={p} />
          ))}
        </section>
      )}

      {review.notes.length > 0 && (
        <section className="w-hostsec" aria-label="Also needed">
          <div className="w-hostsec-head">
            <span className="w-t-label">Also needed</span>
          </div>
          <ul className="w-hostnotes">
            {review.notes.map((n, i) => (
              <li key={i}>
                <Icon name={noteIcon(n.kind, host)} size={14} />
                <span className="tx-col">
                  <span>{n.text}</span>
                  {n.command && <CodeSnippet>{n.command}</CodeSnippet>}
                  {n.link && (
                    <a href={n.link} target="_blank" rel="noreferrer">
                      Read the guide
                      <Icon name="external" size={12} />
                    </a>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function FileChange({ edit }: { edit: HostFileChange }) {
  const name = edit.path.slice(edit.path.lastIndexOf("/") + 1);
  return (
    <Disclosure
      className="w-hostfile"
      defaultOpen
      summary={
        <>
          <FileIcon name={name} />
          <code>{edit.path}</code>
          <Tag tone={edit.before ? "neutral" : "ok"}>{edit.before ? "Changed" : "New file"}</Tag>
        </>
      }
    >
      <DiffView before={edit.before} after={edit.after} label={edit.path} />
    </Disclosure>
  );
}

function LinkProblem({ problem }: { problem: HostSetupProblem }) {
  return (
    <div className="w-hostlink">
      <div className="hd">
        <code>
          {problem.path}:{problem.line}
        </code>
        <span className="w-t-muted">{problem.message}</span>
      </div>
      {problem.fix && (
        <DiffView
          before={problem.text}
          after={problem.fix}
          context={0}
          label={`${problem.path} line ${problem.line}`}
        />
      )}
    </div>
  );
}
