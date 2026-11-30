import { useRef, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Select } from "../Select/Select";
import { IconButton } from "../IconButton/IconButton";
import type { Tone } from "../Status/Status";

import type { IconName } from "../../icons";

export interface Breakpoint {
  /** The preview width this button sets, in px. */
  width: number;
  /** Its name, for the tooltip: "Tablet". */
  name: string;
  icon: IconName;
}

/** Webflow's breakpoints. The default. */
export const WEBFLOW_BREAKPOINTS: readonly Breakpoint[] = [
  { width: 1440, name: "Desktop", icon: "monitor" },
  { width: 991, name: "Tablet", icon: "tablet" },
  { width: 767, name: "Mobile landscape", icon: "tablet-landscape" },
  { width: 479, name: "Mobile portrait", icon: "phone" },
];

/** Tailwind's default breakpoints, as Astro projects usually have them. */
export const TAILWIND_BREAKPOINTS: readonly Breakpoint[] = [
  { width: 1280, name: "xl", icon: "monitor" },
  { width: 1024, name: "lg", icon: "tablet-landscape" },
  { width: 768, name: "md", icon: "tablet" },
  { width: 640, name: "sm", icon: "phone" },
];

/** What a preview width affects in Webflow's cascade (styles apply at a breakpoint and below). */
export const cascade = (width: number): string =>
  width >= 992
    ? "Desktop · base styles"
    : width >= 768
      ? "Tablet · applies at 991 and below"
      : width >= 480
        ? "Mobile landscape · 767 and below"
        : "Mobile portrait · 479 and below";

/** The same, short, for beside the width: "Base", "≤ 991". The long form stays in its tooltip. */
const cascadeScope = (width: number): string =>
  width >= 992 ? "Base" : width >= 768 ? "≤ 991" : width >= 480 ? "≤ 767" : "≤ 479";

/** What a preview width affects with min-width breakpoints, as in Tailwind (styles apply at a breakpoint and up). */
export const minWidthCascade =
  (breakpoints: readonly Breakpoint[]) =>
  (width: number): string => {
    const hit = [...breakpoints].sort((a, b) => b.width - a.width).find((b) => width >= b.width);
    return hit ? `${hit.name} · applies at ${hit.width} and up` : "Base styles";
  };

export interface Environment {
  name: string;
  /** "3 ahead of Live", "Production". */
  note?: string;
  /** The chip's text while it is shown, when that says more than its name: "Staging · 3 behind". */
  chip?: string;
  /** Live and Release: the dot and note turn amber. */
  production?: boolean;
  /**
   * The dot's colour, when the environment's own state decides it: grey for one that isn't available ("Not
   * running", "No custom domain"), red for one that failed. Without it: green, or amber for production.
   */
  tone?: Tone;
}

/** The dot an environment shows. */
export const environmentTone = (e: Environment | undefined): Tone =>
  e?.tone ?? (e?.production ? "warn" : "ok");

export interface ChipOption {
  value: string;
  label: string;
  /** Said after the label, quietly: "acme.webflow.io", "Not running". */
  note?: string;
  /** A dot before the label. */
  tone?: Tone;
  /** The chip's text while it is chosen, when that says more than its label. */
  trigger?: string;
  /** An icon before the label, in place of a dot: a release's tag. */
  icon?: IconName;
}

export interface CanvasChipProps {
  /** What the chip chooses, for screen readers and its menu: "Environment", "Webflow account". */
  label: string;
  /** The chosen option's value. */
  value: string;
  options: readonly ChipOption[];
  onValueChange?: (value: string) => void;
  /** The chip's text when no option is chosen: "Choose an account". */
  placeholder?: string;
  /** An icon in place of the chosen option's dot. */
  icon?: IconName;
  /** More actions under the options, after a separator: "Manage accounts". */
  actions?: readonly { label: string; onSelect: () => void }[];
  /** More options in labelled groups, after a separator. */
  sections?: readonly { label: string; options: readonly ChipOption[] }[];
  /** More texts the chip keeps room for, so it never changes width. */
  sizes?: readonly string[];
}

/**
 * The start of the bar's address: what the address belongs to (the environment, the Webflow account), as a
 * chip that opens a menu of the others.
 */
export function CanvasChip({
  label,
  value,
  options,
  onValueChange,
  placeholder = "Choose",
  icon,
  actions = [],
  sections = [],
  sizes = [],
}: CanvasChipProps) {
  return (
    <Select
      variant="chip"
      label={label}
      value={value}
      options={options}
      onValueChange={onValueChange}
      placeholder={placeholder}
      icon={icon}
      actions={actions}
      sections={sections}
      sizes={sizes}
      menuWidth={220}
    />
  );
}

/** One release of the live site, as Live's picker lists it. */
export interface EnvironmentRelease {
  /** Its tag: "1.2.0". */
  name: string;
  /** "Live" for the one visitors see now, or when it was made. */
  note?: string;
}

export interface EnvironmentChipProps {
  environments: readonly Environment[];
  /** The name of the environment being shown. */
  environment: string;
  onEnvironmentChange?: (name: string) => void;
  /**
   * The release picker in the menu, under one environment (Live): "Live now" (that environment as it is), then each
   * release, newest first. The environment itself moves into this group, so it's listed once.
   */
  releases?: {
    /** The environment they belong to: "Live". */
    of: string;
    /** The group's heading: "Live · example.com". */
    label: string;
    list: readonly EnvironmentRelease[];
    /** The release shown, or null for "Live now" (chosen as the environment itself). */
    value: string | null;
    onValueChange: (release: string) => void;
  };
  /** More texts the chip keeps room for, its widest state, so it never changes width ("Staging · 99+ behind"). */
  sizes?: readonly string[];
}

/** A release's value in the chip's menu, kept apart from the environments' names. */
const RELEASE = "release:";

/**
 * "● Staging": the environment being shown, with its state as the dot; its menu has the others and their notes,
 * and, with `releases`, a release picker under Live. The chip is as wide as its widest state.
 */
export function EnvironmentChip({
  environments,
  environment,
  onEnvironmentChange,
  releases,
  sizes = [],
}: EnvironmentChipProps) {
  const option = (e: Environment): ChipOption => ({
    value: e.name,
    label: e.name,
    note: e.note,
    tone: environmentTone(e),
    ...(e.chip ? { trigger: e.chip } : {}),
  });
  const owner = releases && environments.find((e) => e.name === releases.of);
  const shownRelease = releases && environment === releases.of ? releases.value : null;
  const value = shownRelease ? `${RELEASE}${shownRelease}` : environment;
  return (
    <CanvasChip
      label="Environment"
      value={value}
      placeholder={environment}
      onValueChange={(v) => {
        if (v.startsWith(RELEASE)) return releases?.onValueChange(v.slice(RELEASE.length));
        // "Live now" is Live itself.
        onEnvironmentChange?.(v);
      }}
      options={environments.filter((e) => e !== owner).map(option)}
      sections={
        owner && releases
          ? [
              {
                label: releases.label,
                options: [
                  { ...option(owner), label: `${owner.name} now` },
                  ...releases.list.map((r) => ({
                    value: `${RELEASE}${r.name}`,
                    label: r.name,
                    icon: "tag" as const,
                    note: r.note,
                    trigger: `${owner.name} · ${r.name}`,
                  })),
                ],
              },
            ]
          : []
      }
      sizes={sizes}
    />
  );
}

export interface BreakpointsProps {
  /** The widths offered as buttons. Webflow's by default. */
  breakpoints?: readonly Breakpoint[];
  /** Says what a width affects, in the width's tooltip. Webflow's cascade by default. */
  describeWidth?: (width: number) => string;
  /**
   * The same, short, beside the width when the bar has room: "Base", "≤ 991". Webflow's by default; with a
   * describeWidth of your own and no scopeWidth, that text is shown.
   */
  scopeWidth?: (width: number) => string;
  /** The preview width in px. */
  width: number;
  onWidthChange?: (width: number) => void;
  compare?: boolean;
  /** Shows the Compare button. Without it there is none. */
  onCompareChange?: (compare: boolean) => void;
  /** Shows the All widths button. Without it there is none. */
  onAllWidths?: () => void;
  /** One width menu instead of the buttons, for a narrow window. */
  asMenu?: boolean;
  /** The width without its "px", for a narrow window. */
  hideUnit?: boolean;
}

/** The end of the site's controls in the bar: the breakpoints, the exact width and what it affects. Drag the number to scrub it. */
export function Breakpoints({
  breakpoints = WEBFLOW_BREAKPOINTS,
  describeWidth = cascade,
  scopeWidth,
  width,
  onWidthChange,
  compare = false,
  onCompareChange,
  onAllWidths,
  asMenu = false,
  hideUnit = false,
}: BreakpointsProps) {
  const drag = useRef<{ x: number; width: number } | null>(null);
  // Dragging the number sideways scrubs the width; Shift snaps to 10 px.
  const onPointerMove = (e: PointerEvent<HTMLSpanElement>) => {
    if (!drag.current) return;
    let next = Math.round(drag.current.width + (e.clientX - drag.current.x));
    if (e.shiftKey) next = Math.round(next / 10) * 10;
    onWidthChange?.(Math.max(320, Math.min(1920, next)));
  };
  const said = describeWidth(width);
  const scope = (scopeWidth ?? (describeWidth === cascade ? cascadeScope : describeWidth))(width);
  if (asMenu) {
    const at = breakpoints.find((b) => b.width === width);
    return (
      <div className="w-bps" role="group" aria-label="Width">
        <CanvasChip
          label="Width"
          icon={at?.icon ?? "monitor"}
          value={String(width)}
          placeholder={`${width}`}
          onValueChange={(v) => onWidthChange?.(Number(v))}
          options={[
            ...(at ? [] : [{ value: String(width), label: `${width}`, note: said }]),
            ...breakpoints.map((b) => ({ value: String(b.width), label: `${b.width}`, note: b.name })),
          ]}
        />
      </div>
    );
  }
  return (
    <div className="w-bps" role="group" aria-label="Width">
      {breakpoints.map((b) => (
        <IconButton
          key={b.width}
          icon={b.icon}
          size="sm"
          label={`${b.name} ${b.width}`}
          pressed={b.width === width}
          onClick={() => onWidthChange?.(b.width)}
        />
      ))}
      {/* A native tooltip: it draws above the live page, which an HTML one can't. */}
      <span
        className="w-width"
        title={`${said}. Drag sideways to change the width.`}
        aria-label={`${width} px, ${said}`}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture?.(e.pointerId);
          drag.current = { x: e.clientX, width };
        }}
        onPointerMove={onPointerMove}
        onPointerUp={() => (drag.current = null)}
      >
        <span className="tx v">{width}</span>
        {!hideUnit && <i>px</i>}
      </span>
      <span className="w-cascade tx" title={said} aria-hidden>
        {scope}
      </span>
      {onAllWidths && <IconButton icon="layers" size="sm" label="All widths" onClick={onAllWidths} />}
      {onCompareChange && (
        <IconButton
          icon="figma"
          size="sm"
          label="Compare with Figma"
          pressed={compare}
          onClick={() => onCompareChange(!compare)}
        />
      )}
    </div>
  );
}

/** An address split for truncating in the middle: the start gives way first, the page's own name stays. */
export function splitAddress(host: string, path: string): { host: string; path: string; tail: string } {
  // No path at all (a file's name): nothing after the host.
  if (!path) return { host, path: "", tail: "" };
  const p = path === "/" ? "" : path;
  const last = p.lastIndexOf("/");
  const keep = last > 0 ? p.length - last : Math.min(p.length, 18);
  const tail = keep > 28 ? p.slice(-24) : p.slice(p.length - keep);
  return { host, path: p.slice(0, p.length - tail.length), tail: tail || (p ? "" : "/") };
}

export interface PageControlsProps {
  /** The group's name: "Page". */
  label?: string;
  /** Goes back. Without it, Back is disabled. */
  onBack?: () => void;
  /** Goes forward. Without it, Forward is disabled. */
  onForward?: () => void;
  /** Reloads. Without it, Reload is disabled. */
  onReload?: () => void;
  /** At the start of the address: the environment or the account. */
  chip?: ReactNode;
  /** The host, in secondary text. */
  host: string;
  /** The page, in primary text; "/" for the home page. */
  path?: string;
  /** The full address, for the tooltip. Host and path by default. */
  url?: string;
  /** Opens Go to page. Without it, the address is plain text. */
  onOpenAddress?: () => void;
  /** Opens Go to page: the address button's name. */
  openLabel?: string;
  /** Opens the page in your browser: the ↗ at the address's end. Without it, there is none. */
  onOpenExternal?: () => void;
  /** Leaves no drag gap after the address (another view's controls end the bar's middle). */
  noGap?: boolean;
  /** After the address and its drag gap: the breakpoints, or another view's own buttons. */
  children?: ReactNode;
}

/**
 * The page's controls in the bar, like a browser's: back, forward and reload; the address, which takes the free
 * width, with what it belongs to as a chip at its start and ↗ at its end; a gap that always drags the window; then
 * the breakpoints.
 */
export function PageControls({
  label = "Page",
  onBack,
  onForward,
  onReload,
  chip,
  host,
  path = "/",
  url,
  onOpenAddress,
  openLabel = "Go to page",
  onOpenExternal,
  noGap = false,
  children,
}: PageControlsProps) {
  const parts = splitAddress(host, path);
  const shown = `${host}${path === "/" ? "" : path}`;
  const full = url ?? shown;
  const text = (
    <span className="w-addr-tx">
      <span className="head">
        {parts.host}
        <b>{parts.path}</b>
      </span>
      {parts.tail && <b className="tail">{parts.tail}</b>}
    </span>
  );
  return (
    <div className="w-pagectl" role="toolbar" aria-label={label}>
      <IconButton
        icon="chevron-right"
        label="Back"
        size="sm"
        className="flip-icon"
        disabled={!onBack}
        onClick={onBack}
      />
      <IconButton icon="chevron-right" label="Forward" size="sm" disabled={!onForward} onClick={onForward} />
      <IconButton
        icon="refresh"
        label="Reload"
        size="sm"
        disabled={!onReload}
        onClick={(e) => {
          // One turn of the icon confirms the press, even when the page reloads too fast to see.
          e.currentTarget
            .querySelector("svg")
            ?.animate?.([{ transform: "rotate(0)" }, { transform: "rotate(360deg)" }], {
              duration: 500,
              easing: "cubic-bezier(.64,.05,0,1)",
            });
          onReload?.();
        }}
      />
      <div className="w-addr-field">
        {chip}
        {/* The full address in a native tooltip, which draws above the live page. */}
        {onOpenAddress ? (
          <button
            type="button"
            className="w-addr"
            title={full}
            aria-label={`${openLabel}, now ${shown}`}
            onClick={onOpenAddress}
          >
            {text}
          </button>
        ) : (
          <span className="w-addr static" title={full}>
            {text}
          </span>
        )}
        {onOpenExternal && (
          <IconButton icon="external" size="sm" label="Open in your browser" onClick={onOpenExternal} />
        )}
      </div>
      {/* Empty on purpose: the window moves by it, so the bar always has room to be dragged. */}
      {!noGap && <span className="w-drag-gap" aria-hidden="true" />}
      {children}
    </div>
  );
}

export interface SelectionMarksProps {
  /** The selected element's parents, outermost first. */
  parents?: readonly string[];
  /** The selected element's classes: "section_hero.is-dark". */
  name: string;
  /** Its size: "1280 × 724". */
  size: string;
  onSelectParent?: (parent: string) => void;
  style?: CSSProperties;
}

/** What Weftly draws on the page around the selected element: a box, its labels and its size. */
export function SelectionMarks({ parents = [], name, size, onSelectParent, style }: SelectionMarksProps) {
  return (
    <div className="w-sel" style={style}>
      <div className="lbl">
        {parents.map((p) => (
          <button key={p} type="button" onClick={() => onSelectParent?.(p)}>
            {p}
          </button>
        ))}
        <span className="me">{name}</span>
      </div>
      <div className="sz">{size}</div>
    </div>
  );
}
