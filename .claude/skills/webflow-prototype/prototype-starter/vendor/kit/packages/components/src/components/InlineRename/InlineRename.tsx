import { useEffect, useRef, useState } from "react";
import { cx } from "../../lib/cx";

export interface InlineRenameProps {
  /** The name the field starts with: the current name, or "" for something new. */
  defaultValue: string;
  /** The text in the field. Pass this (with onValueChange) to own it from outside. */
  value?: string;
  onValueChange?: (value: string) => void;
  /** The field's name for screen readers: "Rename hero.css". */
  label: string;
  /** Checks the name as it is typed: a sentence saying why it can't be used, or null. */
  validate?: (name: string) => string | null;
  /** Called with the name to keep: Enter, or leaving the field, with a name that passes. */
  onCommit: (name: string) => void;
  /** Called on Escape, or on leaving the field empty or with a name that doesn't pass. */
  onCancel: () => void;
  /** What is selected at first: all of it, or a file's name without its extension. */
  select?: "all" | "stem";
  /** Changes text as it is typed: a class name turns spaces into hyphens. */
  transform?: (typed: string) => string;
  /** The field's own look in its row: the root's class. */
  className?: string;
}

/**
 * Renaming in place: a field over the row's name that takes focus at once. Enter keeps the name, Escape drops it,
 * and leaving the field keeps it when it passes. A name that can't be used says why under the field.
 */
export function InlineRename({
  defaultValue,
  value,
  onValueChange,
  label,
  validate,
  onCommit,
  onCancel,
  select = "all",
  transform,
  className,
}: InlineRenameProps) {
  const [inner, setInner] = useState(defaultValue);
  const text = value ?? inner;
  const input = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  const error = validate ? validate(text) : null;

  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.focus();
    // Renaming a file selects the name without its extension, as editors do.
    const dot = el.value.lastIndexOf(".");
    el.setSelectionRange(0, select === "stem" && dot > 0 ? dot : el.value.length);
    // Only on the way in: the field is new each time renaming starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = (keep: boolean) => {
    if (done.current) return;
    done.current = true;
    if (keep) onCommit(text.trim());
    else onCancel();
  };
  const passes = text.trim() !== "" && !error;

  return (
    <span className={cx("w-rename", className)}>
      <input
        ref={input}
        aria-label={label}
        aria-invalid={error ? true : undefined}
        value={text}
        spellCheck={false}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          const next = transform ? transform(e.target.value) : e.target.value;
          setInner(next);
          onValueChange?.(next);
        }}
        onKeyDown={(e) => {
          // The row underneath has its own keys (arrows, F2, Delete); none of them apply while typing.
          e.stopPropagation();
          if (e.key === "Enter") {
            e.preventDefault();
            if (passes) finish(true);
            else if (text.trim() === "") finish(false);
          } else if (e.key === "Escape") {
            e.preventDefault();
            finish(false);
          }
        }}
        onBlur={() => finish(passes)}
      />
      {error && (
        <span className="err" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
