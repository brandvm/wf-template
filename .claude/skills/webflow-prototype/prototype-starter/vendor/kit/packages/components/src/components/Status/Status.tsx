import { cx } from "../../lib/cx";
import type { IconName } from "../../icons";
import { Icon } from "../Icon/Icon";

/** Grey means off or idle; green is live; amber needs a look; red needs you; blue is selected or open. */
export type Tone = "neutral" | "ok" | "warn" | "err" | "accent";

const DOT = { neutral: "", ok: "ok", warn: "warn", err: "err", accent: "on" } as const;

/** A 7 px status dot. Always put words beside it: colour never carries the meaning alone. */
export function Dot({ tone = "neutral" }: { tone?: Tone }) {
  return <span className={cx("w-dot", DOT[tone])} />;
}

/** A 10 px ring with a soft halo, for cards. */
export function Ring({ tone = "neutral" }: { tone?: Exclude<Tone, "warn"> }) {
  return <span className={cx("w-ring", DOT[tone])} />;
}

export interface TagProps {
  children: string;
  tone?: Tone;
  /** For branches and commit IDs. */
  mono?: boolean;
  icon?: IconName;
}

const TAG = { neutral: "", ok: "ok", warn: "warn", err: "err", accent: "accent" } as const;

/** A 20 px label for one short fact: “3 ahead of Live”, “Production”. */
export function Tag({ children, tone = "neutral", mono = false, icon }: TagProps) {
  return (
    <span className={cx("w-tag", TAG[tone], mono && "mono")}>
      {icon && <Icon name={icon} size={12} />}
      <span className="tx">{children}</span>
    </span>
  );
}

/** Key symbols that are drawn as icons, with the name a screen reader says. */
const GLYPHS: Record<string, readonly [IconName, string]> = {
  "⌘": ["command", "Command"],
  "⇧": ["arrow-big-up", "Shift"],
  "⌥": ["option", "Option"],
  "⌃": ["chevron-up", "Control"],
  "↵": ["corner-down-left", "Return"],
  "⌫": ["delete", "Delete"],
  "↑": ["arrow-up", "Up"],
  "↓": ["arrow-down", "Down"],
  "←": ["arrow-left", "Left"],
  "→": ["arrow-right", "Right"],
};
/** Key names that may be written out instead of symbols: `<Kbd keys={["mod", "shift", "F"]} />`. */
const NAMES: Record<string, string> = {
  mod: "⌘",
  cmd: "⌘",
  command: "⌘",
  shift: "⇧",
  alt: "⌥",
  opt: "⌥",
  option: "⌥",
  ctrl: "⌃",
  control: "⌃",
  enter: "↵",
  return: "↵",
  backspace: "⌫",
  delete: "⌫",
  up: "↑",
  down: "↓",
  left: "←",
  right: "→",
};
const WORDS: Record<string, string> = { esc: "esc", tab: "tab", space: "space" };

/** Splits a key into icon and text parts: "⇧⌘O" is Shift, Command, O; "mod" is Command. */
export function keyParts(key: string): ({ icon: IconName; name: string } | { text: string })[] {
  const named = NAMES[key.toLowerCase()];
  const source = named ?? WORDS[key.toLowerCase()] ?? key;
  const parts: ({ icon: IconName; name: string } | { text: string })[] = [];
  for (const ch of source) {
    const glyph = GLYPHS[ch];
    const last = parts[parts.length - 1];
    if (glyph) parts.push({ icon: glyph[0], name: glyph[1] });
    else if (last && "text" in last) last.text += ch;
    else parts.push({ text: ch });
  }
  return parts;
}
/** How a key is read aloud: "Shift Command O". */
export const keyLabel = (key: string) =>
  keyParts(key)
    .map((p) => ("icon" in p ? p.name : p.text.trim()))
    .filter(Boolean)
    .join(" ");

/** The parts of a key: symbols drawn as icons, letters and words as text. Never shows key symbols as characters. */
function KeyGlyphs({ k }: { k: string }) {
  return (
    <>
      {keyParts(k).map((p, i) =>
        "icon" in p ? (
          <Icon key={i} name={p.icon} size={12} className="w-key-ic" />
        ) : (
          <span key={i} className="tx">
            {p.text}
          </span>
        ),
      )}
    </>
  );
}

/**
 * Keyboard keys, one chip per key: `<Kbd keys={["mod", "K"]} />`. Key symbols (⌘ ⇧ ⌥ ⌃ ↵ ⌫ and the arrows) are
 * drawn as icons, whether written as symbols or as names (mod, shift, alt, ctrl, enter, backspace, up…).
 */
export function Kbd({ keys }: { keys: readonly string[] }) {
  return (
    <span className="w-kbds" role="img" aria-label={keys.map(keyLabel).join(" ")}>
      {keys.map((k, i) => (
        <span key={i} className="w-kbd" aria-hidden="true">
          <KeyGlyphs k={k} />
        </span>
      ))}
    </span>
  );
}

/** A shortcut written inline without chips, as menus show it on the right of an item: `<Shortcut keys="⇧⌘O" />`. */
export function Shortcut({ keys }: { keys: string | readonly string[] }) {
  const list = typeof keys === "string" ? [keys] : keys;
  return (
    <span className="w-shortcut" role="img" aria-label={list.map(keyLabel).join(" ")}>
      {list.map((k, i) => (
        <span key={i} aria-hidden="true">
          <KeyGlyphs k={k} />
        </span>
      ))}
    </span>
  );
}
