import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { cx } from "../../lib/cx";
import { useControllable } from "../../lib/useControllable";
import { Button } from "../Button/Button";
import { Field } from "../Field/Field";
import { IconButton } from "../IconButton/IconButton";
import { EmptyState } from "../Layout/Layout";
import { Dialog } from "../Overlays/Overlays";
import { Modal } from "../Shell/Shell";
import { Kbd, keyLabel } from "../Status/Status";
import type { ShortcutBindings, ShortcutDef } from "./types";

/* ---------- Keys ---------- */

const CODES: Record<string, string> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  Enter: "enter",
  NumpadEnter: "enter",
  Backspace: "backspace",
  Delete: "backspace",
  Escape: "esc",
  Tab: "tab",
  Space: "space",
  Comma: ",",
  Period: ".",
  Slash: "/",
  Backslash: "\\",
  BracketLeft: "[",
  BracketRight: "]",
  Semicolon: ";",
  Quote: "'",
  Backquote: "`",
  Minus: "-",
  Equal: "=",
};
const MODIFIERS = new Set(["Meta", "Control", "Alt", "Shift", "OS", "Hyper", "Super", "CapsLock", "Fn"]);

/** The fields of a key event that a shortcut is made from. */
export interface KeyPress {
  key: string;
  code: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

/**
 * A key press as Kbd keys, modifiers in the Mac order (Control, Option, Shift, Command): ["shift", "mod", "F"].
 * Uses the physical key, so Option+F is "F", not "ƒ". Null while only modifiers are held.
 */
export function keysFromEvent(e: KeyPress): string[] | null {
  if (MODIFIERS.has(e.key)) return null;
  const main = /^Key[A-Z]$/.test(e.code)
    ? e.code.slice(3)
    : /^Digit\d$/.test(e.code)
      ? e.code.slice(5)
      : /^F\d{1,2}$/.test(e.code)
        ? e.code
        : (CODES[e.code] ?? (e.key.length === 1 ? e.key.toUpperCase() : e.key));
  return [
    ...(e.ctrlKey ? ["ctrl"] : []),
    ...(e.altKey ? ["alt"] : []),
    ...(e.shiftKey ? ["shift"] : []),
    ...(e.metaKey ? ["mod"] : []),
    main,
  ];
}

/** Whether keys can be a shortcut: Command, Control or Option with a key, or a function key on its own. */
export function isUsableShortcut(keys: readonly string[]): boolean {
  const main = keys[keys.length - 1] ?? "";
  if (/^F\d{1,2}$/.test(main)) return true;
  return keys.some((k) => k === "mod" || k === "ctrl" || k === "alt");
}

export const sameKeys = (a: readonly string[] | null, b: readonly string[] | null): boolean =>
  !!a && !!b && a.length === b.length && a.every((k, i) => k.toLowerCase() === b[i]?.toLowerCase());

/** The keys a shortcut has now: its changed keys, or its default. */
export const currentKeys = (def: ShortcutDef, bindings: ShortcutBindings): readonly string[] | null =>
  def.id in bindings ? (bindings[def.id] ?? null) : def.defaultKeys;

const ALIASES: Record<string, string> = {
  mod: "cmd command ⌘ mod",
  shift: "shift ⇧",
  alt: "alt opt option ⌥",
  ctrl: "ctrl control ⌃",
  enter: "enter return ↵",
  backspace: "backspace delete ⌫",
  up: "up ↑",
  down: "down ↓",
  left: "left ←",
  right: "right →",
};

/**
 * Whether a shortcut matches a search. Every word must match: longer words anywhere in the name, group or key
 * names; single characters only a key, so "cmd k" finds Command-K and not every name with a k in it.
 */
export function matchesShortcut(def: ShortcutDef, keys: readonly string[] | null, query: string): boolean {
  const words = query
    .toLowerCase()
    .replace(/([⌘⇧⌥⌃↵⌫↑↓←→])/g, " $1 ")
    .split(/[\s+]+/)
    .filter(Boolean);
  if (words.length === 0) return true;
  const keyWords = (keys ?? []).flatMap((k) => (ALIASES[k.toLowerCase()] ?? k.toLowerCase()).split(" "));
  const text = `${def.label} ${def.group} ${keyWords.join(" ")}`.toLowerCase();
  return words.every((w) => (w.length === 1 ? keyWords.includes(w) : text.includes(w)));
}

const spoken = (keys: readonly string[] | null) => (keys ? keys.map(keyLabel).join(" ") : "none");

/* ---------- Sheet ---------- */

export interface ShortcutSheetProps {
  /** Every command with a shortcut, in the order to show them. Groups follow their first command. */
  shortcuts: readonly ShortcutDef[];
  /** Changed shortcuts by id. Pass this to control them from outside. */
  bindings?: ShortcutBindings;
  /** Changed shortcuts at first, when the sheet manages them itself. */
  defaultBindings?: ShortcutBindings;
  /** Called with every change: only the shortcuts that differ from their default. */
  onBindingsChange?: (bindings: ShortcutBindings) => void;
  /** Closes the sheet: Done, Escape or a click outside. */
  onClose: () => void;
}

type Conflict = { id: string; keys: readonly string[]; other: ShortcutDef };

/**
 * Every keyboard shortcut, grouped, in a modal. Search by name or key. Click a shortcut and press new keys to
 * change it; Backspace removes it, Escape keeps it. A clash with another command asks to Replace or Cancel.
 */
export function ShortcutSheet({
  shortcuts,
  bindings,
  defaultBindings = {},
  onBindingsChange,
  onClose,
}: ShortcutSheetProps) {
  const [map, setMap] = useControllable(bindings, defaultBindings, onBindingsChange);
  const [query, setQuery] = useState("");
  const [recording, setRecording] = useState<string | null>(null);
  const [hint, setHint] = useState<{ id: string; text: string } | null>(null);
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const root = useRef<HTMLDivElement>(null);

  const byId = useMemo(() => new Map(shortcuts.map((s) => [s.id, s])), [shortcuts]);
  const shown = shortcuts.filter((s) => matchesShortcut(s, currentKeys(s, map), query));
  const groups = [...new Set(shown.map((s) => s.group))];
  const changed = Object.keys(map).filter((id) => byId.has(id)).length;

  /** Writes one shortcut, dropping it from the map when it is back to its default. */
  const write = (base: ShortcutBindings, id: string, keys: readonly string[] | null): ShortcutBindings => {
    const def = byId.get(id);
    const next = Object.fromEntries(Object.entries(base).filter(([k]) => k !== id));
    const isDefault = def && (keys === null ? def.defaultKeys === null : sameKeys(keys, def.defaultKeys));
    if (!isDefault) next[id] = keys;
    return next;
  };

  const focusChord = (id: string) =>
    requestAnimationFrame(() =>
      root.current?.querySelector<HTMLButtonElement>(`[data-chord="${CSS.escape(id)}"]`)?.focus(),
    );

  const stop = () => {
    setRecording(null);
    setHint(null);
  };

  const onChordKey = (e: KeyboardEvent<HTMLButtonElement>, def: ShortcutDef) => {
    if (recording !== def.id) return;
    const plain = !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey;
    if (e.key === "Tab") return stop();
    e.preventDefault();
    e.stopPropagation();
    if (plain && e.key === "Escape") return stop();
    if (plain && (e.key === "Backspace" || e.key === "Delete")) {
      setMap(write(map, def.id, null));
      return stop();
    }
    const keys = keysFromEvent(e);
    if (!keys) return;
    if (!isUsableShortcut(keys)) {
      setHint({ id: def.id, text: "Use Command, Control or Option with a key, or a function key." });
      return;
    }
    const other = shortcuts.find((s) => s.id !== def.id && sameKeys(currentKeys(s, map), keys));
    stop();
    if (other) {
      setConflict({ id: def.id, keys, other });
      return;
    }
    setMap(write(map, def.id, keys));
  };

  const replace = () => {
    if (!conflict) return;
    setMap(write(write(map, conflict.other.id, null), conflict.id, conflict.keys));
    setConflict(null);
    focusChord(conflict.id);
  };
  const cancelConflict = () => {
    if (!conflict) return;
    setConflict(null);
    focusChord(conflict.id);
  };

  return (
    <Modal onClose={onClose}>
      <Dialog
        ref={root}
        className="w-wf-keys"
        flush
        title="Keyboard shortcuts"
        text={
          <>
            Click a shortcut, then press keys.{" "}
            <span className="w-wf-keys-how">
              <Kbd keys={["backspace"]} />
              Remove
            </span>{" "}
            <span className="w-wf-keys-how">
              <Kbd keys={["esc"]} />
              Keep
            </span>
          </>
        }
        actions={
          <>
            <Button
              variant="ghost"
              icon="rotate-ccw"
              disabled={changed === 0}
              onClick={() => {
                setConflict(null);
                stop();
                setMap({});
              }}
            >
              Reset all to default
            </Button>
            <span className="sp" />
            <Button variant="primary" onClick={onClose}>
              Done
            </Button>
          </>
        }
      >
        <div className="w-wf-keys-search">
          <Field
            icon="search"
            placeholder="Find a command or a key"
            aria-label="Find a shortcut"
            value={query}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && query) {
                e.preventDefault();
                e.stopPropagation();
                setQuery("");
              }
            }}
          />
        </div>
        <div className="w-wf-keys-list">
          {groups.length === 0 && (
            <EmptyState title="No shortcuts match">
              Try the command's name, or a key such as “cmd k”.
            </EmptyState>
          )}
          {groups.map((g) => (
            <section key={g} aria-label={g}>
              <div className="w-t-caps g">{g}</div>
              <ul>
                {shown
                  .filter((s) => s.group === g)
                  .map((s) => {
                    const keys = currentKeys(s, map);
                    const isChanged = s.id in map;
                    const isRec = recording === s.id;
                    const clash = conflict?.id === s.id ? conflict : null;
                    return (
                      <li key={s.id} className={cx("w-wf-key", isRec && "rec", clash && "clash")}>
                        <span className="l">{s.label}</span>
                        {isChanged && (
                          <IconButton
                            icon="rotate-ccw"
                            size="sm"
                            label={`Reset ${s.label} to ${spoken(s.defaultKeys)}`}
                            onClick={() => {
                              setMap(write(map, s.id, s.defaultKeys));
                              focusChord(s.id);
                            }}
                          />
                        )}
                        {/* eslint-disable-next-line no-restricted-syntax -- the shortcut chord button, which records the keys pressed into it */}
                        <button
                          data-w-part="chord"
                          type="button"
                          className="chord"
                          data-chord={s.id}
                          aria-label={
                            isRec
                              ? `Press the new keys for ${s.label}`
                              : `Change the shortcut for ${s.label}, now ${spoken(keys)}`
                          }
                          aria-pressed={isRec}
                          onClick={() => {
                            setConflict(null);
                            setHint(null);
                            setRecording(isRec ? null : s.id);
                          }}
                          onKeyDown={(e) => onChordKey(e, s)}
                          onBlur={() => isRec && stop()}
                        >
                          {isRec ? (
                            <span className="rec-tx">Press keys</span>
                          ) : keys ? (
                            <Kbd keys={keys} />
                          ) : (
                            <span className="none">None</span>
                          )}
                        </button>
                        {hint?.id === s.id && (
                          <span className="hint" role="status">
                            {hint.text}
                          </span>
                        )}
                        {clash && (
                          <div className="w-wf-clash" role="alert">
                            <span>
                              <Kbd keys={clash.keys} /> is already used by “{clash.other.label}”.
                            </span>
                            <span className="acts">
                              <Button size="sm" variant="ghost" onClick={cancelConflict}>
                                Cancel
                              </Button>
                              <Button size="sm" variant="primary" onClick={replace}>
                                Replace
                              </Button>
                            </span>
                          </div>
                        )}
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
        </div>
        <span className="sr" aria-live="polite">
          {recording ? "Recording. Press the new keys." : ""}
        </span>
      </Dialog>
    </Modal>
  );
}
