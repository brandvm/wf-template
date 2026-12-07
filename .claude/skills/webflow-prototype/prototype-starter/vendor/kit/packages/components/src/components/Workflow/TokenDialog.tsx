import { useId, useRef, useState } from "react";
import { Breadcrumb } from "../Breadcrumb/Breadcrumb";
import { Button } from "../Button/Button";
import { Spinner } from "../Feedback/Feedback";
import { Field } from "../Field/Field";
import { Icon } from "../Icon/Icon";
import { IconButton } from "../IconButton/IconButton";
import { Dialog, WithTooltip } from "../Overlays/Overlays";
import { Modal } from "../Shell/Shell";
import { Tag } from "../Status/Status";
import type { TokenTestResult } from "./types";

export type TokenService = "webflow" | "github";

const SERVICE: Record<
  TokenService,
  {
    name: string;
    placeholder: string;
    /** Where the token is made, step by step, after the service's mark. */
    path: readonly string[];
    /** The scopes to give it, when the dialog isn't told which it needs. */
    scopes: readonly string[];
    url?: string;
  }
> = {
  webflow: {
    name: "Webflow",
    placeholder: "Paste the site's API token",
    path: ["Site settings", "Apps & integrations"],
    scopes: ["sites:read", "pages:read", "cms:read"],
  },
  github: {
    name: "GitHub",
    placeholder: "github_pat_…",
    path: ["Developer settings", "Fine-grained tokens"],
    scopes: ["contents:write"],
    url: "https://github.com/settings/personal-access-tokens/new",
  },
};

const SAFE = "Kept in your macOS Keychain, never in the project.";

export interface TokenDialogProps {
  /** Whose token it is. Sets the title, the help and the wording. */
  service: TokenService;
  /** Checks the token against the API. Resolves with its scopes, or rejects with the API's error. */
  test: (token: string) => Promise<TokenTestResult>;
  /** Stores the token, after a passing test. A rejection shows its message. */
  onSave: (token: string, result: TokenTestResult) => void | Promise<void>;
  /** Closes the dialog without saving. */
  onClose: () => void;
  /** Scopes Weftly needs. A token without them fails the test. */
  requiredScopes?: readonly string[];
  /** A token is already saved, and this one replaces it. */
  replacing?: boolean;
}

type TestState =
  | { state: "idle" }
  | { state: "testing" }
  | { state: "ok"; result: TokenTestResult }
  | { state: "bad"; message: string; raw?: string; scopes?: readonly string[] };

/** Takes the token out of an error message, in case the API repeats it back. */
export const redact = (message: string, token: string): string =>
  token.length >= 4 ? message.split(token).join("[token]") : message;

/**
 * Asks for an API token in a dialog. The field is masked, with show and hide. "Test token" checks it with the
 * API and shows its scopes or the API's error; Save turns on only after a passing test. The token is never
 * shown anywhere else, logged, or put in an error.
 */
export function TokenDialog({
  service,
  test,
  onSave,
  onClose,
  requiredScopes = [],
  replacing = false,
}: TokenDialogProps) {
  const s = SERVICE[service];
  const scopes = requiredScopes.length ? requiredScopes : s.scopes;
  const [token, setToken] = useState("");
  const [shown, setShown] = useState(false);
  const [check, setCheck] = useState<TestState>({ state: "idle" });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const run = useRef(0);
  const helpId = useId();

  const runTest = async () => {
    const value = token.trim();
    if (!value) {
      setCheck({ state: "bad", message: "Paste a token first." });
      return;
    }
    const mine = ++run.current;
    setCheck({ state: "testing" });
    setSaveError(null);
    try {
      const result = await test(value);
      if (mine !== run.current) return;
      const missing = requiredScopes.filter((r) => !result.scopes.includes(r));
      setCheck(
        missing.length
          ? {
              state: "bad",
              message: `${s.name} accepted this token, but it can't do everything Weftly needs. Missing: ${missing.join(", ")}.`,
              scopes: result.scopes,
            }
          : { state: "ok", result },
      );
    } catch (err) {
      if (mine !== run.current) return;
      const raw = err instanceof Error ? err.message : String(err);
      setCheck({
        state: "bad",
        message: `${s.name} didn't accept this token. Check that you copied all of it and that it hasn't expired.`,
        raw: raw ? redact(raw, value) : undefined,
      });
    }
  };

  const save = async () => {
    if (check.state !== "ok") return;
    setSaving(true);
    setSaveError(null);
    try {
      await onSave(token.trim(), check.result);
      onClose();
    } catch (err) {
      setSaveError(redact((err as Error).message || "The token couldn't be saved.", token.trim()));
      setSaving(false);
    }
  };

  return (
    <Modal onClose={onClose} dismissOnBackdrop={false}>
      <Dialog
        className="w-wf-token"
        title={replacing ? `Replace the ${s.name} token` : `${s.name} API token`}
        actions={
          <>
            <WithTooltip wide text={SAFE}>
              <span className="w-wf-token-safe">
                <Icon name="lock" size={12} />
                <span>Keychain</span>
                <span className="w-sr">{`: ${SAFE}`}</span>
              </span>
            </WithTooltip>
            <span className="sp" />
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" disabled={check.state !== "ok"} loading={saving} onClick={save}>
              Save token
            </Button>
          </>
        }
      >
        <div className="w-wf-token-how" id={helpId}>
          <span className="where">
            <Icon name={service} size={14} />
            <span className="w-sr">{`Make it in ${s.name}: `}</span>
            <Breadcrumb label={`Where to make the ${s.name} token`} items={s.path} />
          </span>
          {scopes.length > 0 && (
            <span className="scopes">
              <span className="w-sr">It needs: </span>
              {scopes.map((sc) => (
                <Tag key={sc} mono>
                  {sc}
                </Tag>
              ))}
            </span>
          )}
        </div>
        <div className="w-wf-token-row">
          <Field
            mono
            type={shown ? "text" : "password"}
            aria-label={`${s.name} token`}
            aria-describedby={helpId}
            placeholder={s.placeholder}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={token}
            onChange={(e) => {
              setToken(e.target.value);
              run.current++;
              setCheck({ state: "idle" });
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void runTest();
              }
            }}
            trailing={
              <IconButton
                icon={shown ? "eye-off" : "eye"}
                size="sm"
                label={shown ? "Hide token" : "Show token"}
                pressed={shown}
                onClick={(e) => {
                  e.preventDefault();
                  setShown(!shown);
                }}
              />
            }
          />
          <Button disabled={check.state === "testing"} onClick={() => void runTest()}>
            Test token
          </Button>
        </div>
        <TokenResult check={check} name={s.name} />
        {s.url && (
          <span className="w-wf-token-make">
            <Button
              size="sm"
              icon={service}
              iconRight="external"
              onClick={() => window.open(s.url, "_blank", "noopener,noreferrer")}
            >
              Create token
            </Button>
          </span>
        )}
        {saveError && (
          <span className="w-wf-err" role="alert">
            {saveError}
          </span>
        )}
      </Dialog>
    </Modal>
  );
}

function TokenResult({ check, name }: { check: TestState; name: string }) {
  if (check.state === "idle")
    return (
      <span className="w-wf-tokst" role="status">
        <span>Test the token to save it.</span>
      </span>
    );
  if (check.state === "testing")
    return (
      <span className="w-wf-tokst" role="status">
        <Spinner />
        <span>Testing with {name}</span>
      </span>
    );
  if (check.state === "ok")
    return (
      <div className="w-wf-tokst ok" role="status">
        <Icon name="circle-check" size={14} />
        <span className="col">
          <span>It works{check.result.account ? `, connected to ${check.result.account}` : ""}. It can:</span>
          <span className="scopes">
            {check.result.scopes.length ? (
              check.result.scopes.map((sc) => (
                <Tag key={sc} mono>
                  {sc}
                </Tag>
              ))
            ) : (
              <span className="w-t-muted">No scopes listed</span>
            )}
          </span>
        </span>
      </div>
    );
  return (
    <div className="w-wf-tokst bad" role="alert">
      <Icon name="circle-alert" size={14} />
      <span className="col">
        <span>{check.message}</span>
        {check.scopes && check.scopes.length > 0 && (
          <span className="scopes">
            {check.scopes.map((sc) => (
              <Tag key={sc} mono>
                {sc}
              </Tag>
            ))}
          </span>
        )}
        {check.raw && <code className="raw">{check.raw}</code>}
      </span>
    </div>
  );
}
