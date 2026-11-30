// Undo and redo for file actions on a tree: create, rename, move, duplicate and delete. The tree is data, so
// each action keeps the tree from before it. Putting a deleted file's contents back is the app's job (it moves
// files to the Trash); this keeps what the tree shows in step with it.
import { useCallback, useState } from "react";
import type { FileNode } from "./FileTree";

interface Entry {
  files: readonly FileNode[];
  /** What was done, for "Undo delete hero.css". */
  label: string;
}

export interface FileHistory {
  files: readonly FileNode[];
  /** Records a change. `label` says what was done: "Deleted hero.css". */
  apply: (next: readonly FileNode[], label: string) => void;
  /** Goes back one change. Returns its label, or null when there is nothing to undo. */
  undo: () => string | null;
  redo: () => string | null;
  /** The label of the change Undo would reverse. */
  undoLabel: string | null;
  redoLabel: string | null;
}

/** A file tree with undo and redo. Keeps the last `limit` changes. */
export function useFileHistory(initial: readonly FileNode[], limit = 50): FileHistory {
  const [state, setState] = useState<{ past: Entry[]; files: readonly FileNode[]; future: Entry[] }>({
    past: [],
    files: initial,
    future: [],
  });
  const apply = useCallback(
    (next: readonly FileNode[], label: string) =>
      setState((s) =>
        next === s.files
          ? s
          : { past: [...s.past, { files: s.files, label }].slice(-limit), files: next, future: [] },
      ),
    [limit],
  );
  const undo = useCallback(() => {
    const last = state.past[state.past.length - 1];
    if (!last) return null;
    setState((s) => {
      const entry = s.past[s.past.length - 1];
      if (!entry) return s;
      return {
        past: s.past.slice(0, -1),
        files: entry.files,
        future: [{ files: s.files, label: entry.label }, ...s.future],
      };
    });
    return last.label;
  }, [state.past]);
  const redo = useCallback(() => {
    const next = state.future[0];
    if (!next) return null;
    setState((s) => {
      const entry = s.future[0];
      if (!entry) return s;
      return {
        past: [...s.past, { files: s.files, label: entry.label }],
        files: entry.files,
        future: s.future.slice(1),
      };
    });
    return next.label;
  }, [state.future]);
  return {
    files: state.files,
    apply,
    undo,
    redo,
    undoLabel: state.past[state.past.length - 1]?.label ?? null,
    redoLabel: state.future[0]?.label ?? null,
  };
}
