import { useId, useMemo, useRef, type KeyboardEvent, type ReactNode } from "react";
import type { IconName } from "../../icons";
import { cx } from "../../lib/cx";
import { useControllable } from "../../lib/useControllable";
import { Button } from "../Button/Button";
import { Field } from "../Field/Field";
import { Icon } from "../Icon/Icon";
import { IconButton } from "../IconButton/IconButton";
import { RadioGroup } from "../Inputs/Inputs";
import { EmptyState } from "../Layout/Layout";
import { WithTooltip } from "../Overlays/Overlays";
import { Segmented } from "../Segmented/Segmented";

/** Which level a setting's value comes from: Weftly's default, the project (shared), or just you in this project. */
export type SettingSource = "defaults" | "project" | "local";

/** Where a project setting is saved: for everyone on the project, or just you. */
export type SettingScope = "project" | "local";

/** How each level is named on screen. */
export const SETTING_SOURCE_LABELS: Readonly<Record<SettingSource, string>> = {
  defaults: "Weftly default",
  project: "This project",
  local: "Just me here",
};

const SOURCE_ICONS: Readonly<Record<SettingSource, IconName>> = {
  defaults: "settings-2",
  project: "folder",
  local: "user",
};

/** The file each project level is saved in. */
export const SETTING_SCOPE_FILES: Readonly<Record<SettingScope, string>> = {
  project: ".weftly/settings.json",
  local: ".weftly/settings.local.json",
};

/* ---------- Setting row ---------- */

export interface SettingRowProps {
  /** What the setting is: "Tab size". */
  title: string;
  /** One or two plain sentences on what it does. */
  description?: ReactNode;
  /**
   * What it does, in a tooltip on the title instead of under it, where the title already says it ("Wrap long
   * lines"). Screen readers hear it as the row's description.
   */
  tip?: string;
  /** Where the value in force comes from. Shown as a small tag; null for a setting with only one level. */
  source?: SettingSource | null;
  /** Puts the value back to the level below. Shows "Reset to default" while the setting is overridden. */
  onReset?: () => void;
  /**
   * Names the source in the tag instead of the usual words, for a default that doesn't come from Weftly:
   * "From the repo".
   */
  sourceLabel?: string;
  /** A further line under the description: "2 projects change this". */
  note?: ReactNode;
  /** The control: a Switch, Segmented, NumberField or Select. Give it an accessible name of its own. */
  children?: ReactNode;
  /** An id for the row, so a search or a link can point at it. */
  id?: string;
  className?: string;
}

/** The small tag that says where a value comes from. */
export function SettingSourceTag({
  source,
  label,
}: {
  /** The level the value comes from. */ source: SettingSource;
  /** Words in place of the level's usual name. */ label?: string;
}) {
  return (
    <span className={cx("w-setsrc", source !== "defaults" && "set")}>
      <Icon name={SOURCE_ICONS[source]} size={12} />
      <span className="tx">{label ?? SETTING_SOURCE_LABELS[source]}</span>
    </span>
  );
}

/**
 * One setting: its title and description, a tag saying where its value comes from, and its control. While the
 * project or you override it, "Reset to default" puts it back.
 */
export function SettingRow({
  title,
  description,
  tip,
  source = "defaults",
  onReset,
  sourceLabel,
  note,
  children,
  id,
  className,
}: SettingRowProps) {
  const auto = useId();
  const titleId = `${id ?? auto}-title`;
  const descId = `${id ?? auto}-desc`;
  const overridden = source !== null && source !== "defaults";
  return (
    <div
      id={id}
      role="group"
      aria-labelledby={titleId}
      aria-describedby={description || tip ? descId : undefined}
      className={cx("w-setrow", overridden && "overridden", className)}
    >
      <div className="tx-col">
        <div className="head">
          {tip && !description ? (
            <WithTooltip text={tip} wide>
              <b id={titleId}>{title}</b>
            </WithTooltip>
          ) : (
            <b id={titleId}>{title}</b>
          )}
          {source && <SettingSourceTag source={source} label={sourceLabel} />}
        </div>
        {description ? (
          <small id={descId}>{description}</small>
        ) : (
          tip && (
            <span id={descId} className="w-sr">
              {tip}
            </span>
          )
        )}
        {note && <small className="note">{note}</small>}
      </div>
      <div className="ctl">
        {overridden && onReset && (
          <Button
            size="sm"
            variant="ghost"
            icon="rotate-ccw"
            aria-label={`Reset to default: ${title}`}
            onClick={onReset}
          >
            Reset to default
          </Button>
        )}
        {children}
      </div>
    </div>
  );
}

/* ---------- Scope switch ---------- */

export interface ScopeSwitchProps {
  /** The chosen scope. Pass this to control it from outside. */
  value?: SettingScope;
  /** The scope chosen at first when the switch manages itself. Default "project". */
  defaultValue?: SettingScope;
  /** Called when the choice changes. */
  onValueChange?: (scope: SettingScope) => void;
  /** The question. Default: "For everyone on this project, or just you?" */
  question?: string;
  /** What is changing, in words: "Tab size, 2 to 4". */
  change?: ReactNode;
  /** Adds Save, which calls this with the chosen scope. Enter on a choice saves too. */
  onConfirm?: (scope: SettingScope) => void;
  /** Adds Cancel. Escape cancels too. */
  onCancel?: () => void;
  /** Two cards with an icon each, or a compact two-option switch for tight spaces. */
  variant?: "radios" | "compact";
  className?: string;
}

// The footer says which file each one saves to, so the choices need no line of explanation.
const SCOPE_OPTIONS = [
  { value: "project", label: "Everyone on this project", icon: "folder" },
  { value: "local", label: "Just me", icon: "user" },
] as const;

/**
 * Asks where a change to a project setting should go: for everyone on the project (committed) or just you
 * (git-ignored). Says which file it will be saved in.
 */
export function ScopeSwitch({
  value,
  defaultValue = "project",
  onValueChange,
  question = "For everyone on this project, or just you?",
  change,
  onConfirm,
  onCancel,
  variant = "radios",
  className,
}: ScopeSwitchProps) {
  const [scope, setScope] = useControllable<SettingScope>(value, defaultValue, onValueChange);
  const qId = useId();
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape" && onCancel) {
      e.preventDefault();
      onCancel();
    } else if (e.key === "Enter" && onConfirm && (e.target as HTMLElement).getAttribute("role") === "radio") {
      e.preventDefault();
      onConfirm(scope);
    }
  };
  return (
    // The group catches Escape and Enter from the controls inside it; it is not a control itself.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      role="group"
      aria-labelledby={qId}
      className={cx("w-scope", variant, className)}
      onKeyDown={onKeyDown}
    >
      <div className="q">
        <b id={qId}>{question}</b>
        {change && <small>{change}</small>}
      </div>
      {variant === "compact" ? (
        <Segmented<SettingScope>
          label={question}
          variant="full"
          value={scope}
          onValueChange={setScope}
          options={[
            { value: "project", label: "Everyone", icon: "folder" },
            { value: "local", label: "Just me", icon: "user" },
          ]}
        />
      ) : (
        <RadioGroup<SettingScope>
          label={question}
          variant="card"
          value={scope}
          onValueChange={setScope}
          options={SCOPE_OPTIONS}
        />
      )}
      <div className="foot">
        <small className="where">
          Saves to <code>{SETTING_SCOPE_FILES[scope]}</code>
        </small>
        {onCancel && (
          <Button size="sm" onClick={onCancel}>
            Cancel
          </Button>
        )}
        {onConfirm && (
          <Button size="sm" variant="primary" onClick={() => onConfirm(scope)}>
            Save
          </Button>
        )}
      </div>
    </div>
  );
}

/* ---------- Settings page ---------- */

/** One row on a settings page: a SettingRow's props, an id and the control. */
export interface SettingsPageRow extends Omit<SettingRowProps, "children" | "id" | "className"> {
  /** Unique on the page: "editor.tabSize". */
  id: string;
  /** The control, as for SettingRow. */
  control: ReactNode;
  /** More words the search should find it by: "indent", "spaces". */
  keywords?: readonly string[];
}

export interface SettingsPageSection {
  /** The heading: "Editor". */
  title: string;
  /** A line under the heading. */
  description?: string;
  rows: readonly SettingsPageRow[];
}

export interface SettingsPageProps {
  /** The page heading. Leave it out when the page sits under a heading of its own. */
  title?: string;
  /** Rows grouped under headings, in order. */
  sections: readonly SettingsPageSection[];
  /** The search text. Pass this to control it from outside. */
  query?: string;
  /** The search text at first when the page manages itself. */
  defaultQuery?: string;
  /** Called as the search text changes. */
  onQueryChange?: (query: string) => void;
  /** Something beside the search, such as a level switch. */
  toolbar?: ReactNode;
  /**
   * Whether the page has its own search field. Turn it off when the search lives elsewhere (a sidebar) and pass
   * `query`: the count then shows only while there is a query.
   */
  search?: boolean;
  className?: string;
}

const textOf = (node: ReactNode): string =>
  typeof node === "string" || typeof node === "number" ? String(node) : "";

/** Whether a row matches every word of the search, by title, description, keywords, section or source. */
function matches(row: SettingsPageRow, section: SettingsPageSection, words: readonly string[]): boolean {
  if (words.length === 0) return true;
  const hay = [
    row.title,
    textOf(row.description),
    ...(row.keywords ?? []),
    section.title,
    row.source === null ? "" : (row.sourceLabel ?? SETTING_SOURCE_LABELS[row.source ?? "defaults"]),
    row.id,
  ]
    .join(" ")
    .toLowerCase();
  return words.every((w) => hay.includes(w));
}

/**
 * Settings grouped under headings, with a search that filters rows as you type. Each row says where its value
 * comes from and can be reset when it is overridden. Escape clears the search.
 */
export function SettingsPage({
  title,
  sections,
  query,
  defaultQuery = "",
  onQueryChange,
  toolbar,
  search: hasSearch = true,
  className,
}: SettingsPageProps) {
  const [q, setQ] = useControllable(query, defaultQuery, onQueryChange);
  const base = useId();
  const search = useRef<HTMLInputElement>(null);
  // Clearing removes the button that was pressed, so focus goes back to the search.
  const clear = () => {
    setQ("");
    search.current?.focus();
  };
  const words = useMemo(() => q.trim().toLowerCase().split(/\s+/).filter(Boolean), [q]);
  const shown = useMemo(
    () =>
      sections
        .map((s) => ({ ...s, rows: s.rows.filter((r) => matches(r, s, words)) }))
        .filter((s) => s.rows.length > 0),
    [sections, words],
  );
  const count = shown.reduce((n, s) => n + s.rows.length, 0);
  const total = sections.reduce((n, s) => n + s.rows.length, 0);

  return (
    <div className={cx("w-setpage", className)}>
      {title && <h2 className="title">{title}</h2>}
      {hasSearch && (
        <div className="bar">
          <div className="search">
            <Field
              ref={search}
              icon="search"
              type="search"
              aria-label="Search settings"
              placeholder="Search settings"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && q) {
                  e.preventDefault();
                  setQ("");
                }
              }}
              trailing={
                q ? <IconButton icon="close" label="Clear search" size="sm" onClick={clear} /> : undefined
              }
            />
          </div>
          {toolbar}
        </div>
      )}
      {(hasSearch || words.length > 0) && (
        <p className="count" role="status">
          {words.length === 0
            ? `${total} settings`
            : count === 1
              ? "1 setting matches"
              : `${count} settings match`}
        </p>
      )}
      {shown.length === 0 ? (
        <EmptyState
          title="No settings match"
          action={
            <Button size="sm" onClick={clear}>
              Show all settings
            </Button>
          }
        >
          {`Nothing matches “${q.trim()}”. Try another word.`}
        </EmptyState>
      ) : (
        shown.map((s, i) => {
          const headingId = `${base}-s${i}`;
          return (
            <section key={s.title} aria-labelledby={headingId} className="sec">
              <h3 id={headingId}>{s.title}</h3>
              {s.description && <p className="sec-desc">{s.description}</p>}
              <div className="rows">
                {s.rows.map((r) => (
                  <SettingRow
                    key={r.id}
                    id={r.id}
                    title={r.title}
                    description={r.description}
                    source={r.source}
                    sourceLabel={r.sourceLabel}
                    onReset={r.onReset}
                    note={r.note}
                  >
                    {r.control}
                  </SettingRow>
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
