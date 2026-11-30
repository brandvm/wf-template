// The data the carried-over workflow components show. The app fills these from git, the shortcut registry,
// its push queue, the setup checks, Figma and the Webflow site.
import type { IconName } from "../../icons";

/** One file in a push. */
export interface PushFile {
  path: string;
  change: "added" | "changed" | "removed";
}

/** One push to the client link, newest first in a list. */
export interface Push {
  id: string;
  /** The commit. Shown shortened. */
  sha: string;
  /** Who pushed it. Without it, a push says only when: one person's history. */
  author?: string;
  /** ISO 8601. */
  at: string;
  /** The first line of the commit message. */
  message: string;
  files: readonly PushFile[];
}

/** One command that can have a keyboard shortcut. */
export interface ShortcutDef {
  id: string;
  /** What it does: "Find in files". */
  label: string;
  /** The heading it sits under: "Code", "View". */
  group: string;
  /** Its keys out of the box, as Kbd takes them: ["mod", "shift", "F"]. null for none. */
  defaultKeys: readonly string[] | null;
}

/** Changed shortcuts by id. A missing id uses its default; null means no shortcut. */
export type ShortcutBindings = Readonly<Record<string, readonly string[] | null>>;

/** A push waiting to be sent. */
export interface QueuedSave {
  id: string;
  /** What changed: "Hero spacing". */
  message: string;
  /** How many files. */
  files: number;
  /** When it was saved, ISO 8601. */
  at: string;
  state: "waiting" | "sending" | "failed";
  /** Why it failed, in plain words. */
  error?: string;
}

/** One thing the setup doctor checks. */
export interface SetupCheck {
  id: string;
  /** "Node.js", "Signed in to GitHub". */
  label: string;
  state: "waiting" | "checking" | "ok" | "problem";
  /** What was found: "v22.11.0", or the problem in a few words. */
  detail?: string;
  /** How to fix it, in one or two sentences. */
  fix?: string;
  /** A command that fixes it, to paste in Terminal. */
  command?: string;
  /** The button that fixes it in place: "Sign in to GitHub". Needs onFix. */
  fixLabel?: string;
  /** Not needed to use Weftly. */
  optional?: boolean;
  /** The service's mark before the name, which can then be just the service: "github" and "GitHub". */
  icon?: IconName;
}

/** What a token test found. */
export interface TokenTestResult {
  /** What the token is allowed to do: "sites:read", "repo". */
  scopes: readonly string[];
  /** Who or what it belongs to: "ada", "Example site". */
  account?: string;
}

/** A top-level frame in the Figma file. */
export interface FigmaFrame {
  id: string;
  name: string;
  width: number;
  height: number;
}

/** Which page each Figma frame shows, by frame id. null or missing is unmapped. */
export type FrameMap = Readonly<Record<string, string | null>>;

/** A class on the site. Combo classes sit under their base. */
export interface SiteClass {
  name: string;
  /** How many elements use it. */
  count: number;
  /** Combo classes used with this base: "is-primary" under "button". */
  combos?: readonly SiteClass[];
}

/** One element that uses a class. */
export interface ClassUse {
  id: string;
  /** The page path: "/about". */
  page: string;
  /** How to recognise the element: "Section · hero_wrap". */
  element: string;
}
