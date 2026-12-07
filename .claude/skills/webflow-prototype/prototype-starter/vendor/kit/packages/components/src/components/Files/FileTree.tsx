import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { cx } from "../../lib/cx";
import { materialFileId, materialFolderId, useFileIconTheme } from "../../lib/fileIcons";
import { MATERIAL_SVGS } from "../../icons/files";
import type { IconName } from "../../icons";
import { Icon } from "../Icon/Icon";
import { Field } from "../Field/Field";
import { IconButton } from "../IconButton/IconButton";
import { InlineRename } from "../InlineRename/InlineRename";
import { PanelHead } from "../Layout/Layout";
import { Menu, MenuItem } from "../Overlays/Overlays";

/* ---------- Data ---------- */

/** Where a file stands in git, shown as a coloured letter like an editor's explorer. */
export type FileStatus = "modified" | "added" | "untracked" | "deleted" | "conflict";

export interface FileNode {
  name: string;
  /** Present for a folder (it may be empty). */
  children?: readonly FileNode[];
  status?: FileStatus;
  /** Ignored by git (in .gitignore): drawn dimmed, as editors do. */
  ignored?: boolean;
}

const BY_EXTENSION: Record<string, IconName> = {
  astro: "file-code",
  ts: "file-code",
  tsx: "file-code",
  js: "file-code",
  jsx: "file-code",
  mjs: "file-code",
  cjs: "file-code",
  vue: "file-code",
  svelte: "file-code",
  css: "file-code",
  scss: "file-code",
  html: "file-code",
  json: "file-json",
  jsonc: "file-json",
  md: "file-text",
  mdx: "file-text",
  txt: "file-text",
  yml: "file-cog",
  yaml: "file-cog",
  toml: "file-cog",
  env: "file-lock",
  lock: "file-lock",
  sh: "file-terminal",
  png: "file-image",
  jpg: "file-image",
  jpeg: "file-image",
  gif: "file-image",
  webp: "file-image",
  svg: "file-image",
  avif: "file-image",
  ico: "file-image",
  mp4: "file-video",
  webm: "file-video",
  mov: "file-video",
  mp3: "file-audio",
  wav: "file-audio",
  woff: "file-type",
  woff2: "file-type",
  ttf: "file-type",
  otf: "file-type",
  zip: "file-archive",
  gz: "file-archive",
  csv: "file-spreadsheet",
  pdf: "file-text",
};

/** The icon for a file, from its extension (or the whole name for dotfiles such as .env). */
export const fileIcon = (name: string): IconName => {
  const lower = name.toLowerCase();
  if (lower.startsWith(".env")) return "file-lock";
  const ext = lower.includes(".") ? lower.slice(lower.lastIndexOf(".") + 1) : "";
  return BY_EXTENSION[ext] ?? "file";
};

const STATUS: Record<FileStatus, [letter: string, word: string]> = {
  modified: ["M", "modified"],
  added: ["A", "added"],
  untracked: ["U", "untracked"],
  deleted: ["D", "deleted"],
  conflict: ["!", "has a conflict"],
};

const join = (base: string, name: string) => (base ? `${base}/${name}` : name);
const parentOf = (path: string) => (path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");
const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);
const sortNodes = (list: readonly FileNode[]) =>
  [...list].sort((a, b) => Number(!!b.children) - Number(!!a.children) || a.name.localeCompare(b.name));

/* ---------- Pure operations on a tree (for undo, tests, and optimistic updates) ---------- */

/** The node at a path, if there is one. "" is the root. */
export function findFile(files: readonly FileNode[], path: string): FileNode | undefined {
  let list = files;
  let found: FileNode | undefined;
  for (const part of path.split("/").filter(Boolean)) {
    found = list.find((n) => n.name === part);
    if (!found) return undefined;
    list = found.children ?? [];
  }
  return found;
}

/** Applies a change to the children of the folder at `folder` ("" for the root). */
function inFolder(
  files: readonly FileNode[],
  folder: string,
  change: (children: readonly FileNode[]) => readonly FileNode[],
): readonly FileNode[] {
  if (!folder) return change(files);
  const [head, ...rest] = folder.split("/");
  return files.map((n) =>
    n.name === head && n.children ? { ...n, children: inFolder(n.children, rest.join("/"), change) } : n,
  );
}

/** Why a name can't be used in a folder, or null when it can. */
export function checkName(
  files: readonly FileNode[],
  folder: string,
  name: string,
  except?: string,
): string | null {
  const trimmed = name.trim();
  if (!trimmed) return "Give it a name";
  if (/[/\\]/.test(trimmed)) return "A name can't contain / or \\";
  if (trimmed === "." || trimmed === "..") return "That name is reserved";
  const siblings = folder ? (findFile(files, folder)?.children ?? []) : files;
  if (siblings.some((n) => n.name === trimmed && n.name !== except))
    return `“${trimmed}” already exists here`;
  return null;
}

export const fileOps = {
  create(files: readonly FileNode[], folder: string, name: string, kind: "file" | "folder") {
    const node: FileNode = kind === "folder" ? { name, children: [] } : { name, status: "untracked" };
    return inFolder(files, folder, (children) => [...children, node]);
  },
  rename(files: readonly FileNode[], path: string, name: string) {
    return inFolder(files, parentOf(path), (children) =>
      children.map((n) => (n.name === nameOf(path) ? { ...n, name } : n)),
    );
  },
  remove(files: readonly FileNode[], path: string) {
    return inFolder(files, parentOf(path), (children) => children.filter((n) => n.name !== nameOf(path)));
  },
  /** Moves a file or folder into another folder. Refuses a move into itself or its own subfolder. */
  move(files: readonly FileNode[], path: string, toFolder: string) {
    const node = findFile(files, path);
    if (!node || parentOf(path) === toFolder || toFolder === path || toFolder.startsWith(`${path}/`))
      return files;
    if (checkName(files, toFolder, node.name)) return files;
    return inFolder(fileOps.remove(files, path), toFolder, (children) => [...children, node]);
  },
  /** A copy beside the original, named "hero copy.astro", "hero copy 2.astro" and so on. */
  duplicate(files: readonly FileNode[], path: string) {
    const node = findFile(files, path);
    if (!node) return files;
    const folder = parentOf(path);
    const dot = node.children ? -1 : node.name.lastIndexOf(".");
    const stem = dot > 0 ? node.name.slice(0, dot) : node.name;
    const ext = dot > 0 ? node.name.slice(dot) : "";
    let n = 1;
    let name = `${stem} copy${ext}`;
    while (checkName(files, folder, name)) name = `${stem} copy ${++n}${ext}`;
    return inFolder(files, folder, (children) => [
      ...children,
      { ...node, name, status: "untracked" as const },
    ]);
  },
};

/* ---------- Icons ---------- */

export interface FileIconProps {
  /** The file or folder name: "Hero.astro", "components". */
  name: string;
  folder?: boolean;
  /** For a folder: drawn open. */
  open?: boolean;
  size?: 16 | 14 | 12;
}

/**
 * The icon for a file or folder, in the theme set on WeftlyProvider: colour icons from Material Icon Theme by
 * default (an Astro file gets the Astro mark, `components` gets its own folder), or Weftly's line icons.
 */
export function FileIcon({ name, folder = false, open = false, size = 14 }: FileIconProps) {
  const theme = useFileIconTheme();
  if (theme === "mono")
    return <Icon name={folder ? (open ? "folder-open" : "folder") : fileIcon(name)} size={size} />;
  const id = folder ? materialFolderId(name, open) : materialFileId(name);
  return (
    <span
      className="w-fileicon"
      style={{ width: size, height: size }}
      aria-hidden="true"
      // Generated at build time from the icon theme's own files, never from user input.
      dangerouslySetInnerHTML={{ __html: MATERIAL_SVGS[id] ?? "" }}
    />
  );
}

/** A small rounded label to drag instead of the browser's snapshot of the row. */
function dragGhost(e: DragEvent<HTMLElement>, name: string) {
  const ghost = document.createElement("div");
  ghost.className = "w w-drag-ghost";
  ghost.textContent = name;
  document.body.appendChild(ghost);
  e.dataTransfer.setDragImage?.(ghost, 10, 12);
  // The browser copies the image when the drag starts, so the element can go straight away.
  setTimeout(() => ghost.remove(), 0);
}

/* ---------- Component ---------- */

export interface FileTreeProps {
  files: readonly FileNode[];
  /** The tree's name for screen readers. */
  label: string;
  /** A heading with the panel's buttons above the tree: "Files". Leave it out for a bare tree. */
  title?: string;
  /** The selected path. Pass this to control it from outside. */
  selected?: string;
  defaultSelected?: string;
  /** Called with the path of the row that was selected: a file or a folder. */
  onSelect?: (path: string) => void;
  /** Called when a file is opened: a click, or Enter. */
  onOpen?: (path: string) => void;
  /** Folder paths that start closed. Everything else starts open. */
  defaultCollapsed?: readonly string[];
  /**
   * Every selected path: ⌘-click adds or removes a row, Shift-click selects a range, ⌘A selects all. Pass this to
   * control it from outside. `selected` stays the focused row.
   */
  selectedPaths?: readonly string[];
  onSelectionChange?: (paths: readonly string[]) => void;
  /** Shows a field that filters the tree by name, opening the folders that hold matches. */
  filterable?: boolean;
  /** A folder holding only one folder shows as one row, "src/components", as editors do. On by default. */
  compact?: boolean;

  /* File management. Each action appears only when its handler is given. */
  /** A new file or folder was named. `folder` is "" for the project root. */
  onCreate?: (folder: string, name: string, kind: "file" | "folder") => void;
  onRename?: (path: string, name: string) => void;
  /** Asks to delete. Confirm with the person before deleting anything. */
  onDelete?: (path: string) => void;
  /** Asks to delete everything selected, when more than one row is. Without it, Delete acts on one row. */
  onDeleteMany?: (paths: readonly string[]) => void;
  onDuplicate?: (path: string) => void;
  /** A row was dragged into a folder ("" for the root). */
  onMove?: (path: string, toFolder: string) => void;
  /** Files were dropped in from outside the app (Finder), into a folder. */
  onDropFiles?: (folder: string, files: FileList) => void;
  onCopyPath?: (path: string) => void;
  onReveal?: (path: string) => void;
  /** Sends the file or folder to the assistant as context. */
  onAddToChat?: (path: string) => void;
  /** ⌘Z in the tree: undo the last file action. Pair with useFileHistory. */
  onUndo?: () => void;
  /** ⇧⌘Z in the tree. */
  onRedo?: () => void;
}

interface Row {
  /** For a compact chain, the deepest folder. */
  node: FileNode;
  path: string;
  depth: number;
  /** What the row shows: the name, or "src/components" for a compact chain. */
  label: string;
}

/** The label with the part that matches the filter marked. */
function marked(label: string, query: string) {
  const at = query ? label.toLowerCase().indexOf(query) : -1;
  if (at < 0) return label;
  return (
    <>
      {label.slice(0, at)}
      <mark>{label.slice(at, at + query.length)}</mark>
      {label.slice(at + query.length)}
    </>
  );
}

type Draft = { kind: "file" | "folder"; folder: string } | { kind: "rename"; path: string };

/*
 * Why FileTree is its own component and not built on Tree: Tree is a single-selection outline of one page's
 * elements (Layers). FileTree needs what an editor's explorer does and Tree has no use for: several rows selected
 * at once (⌘-click, Shift-click, ⌘A) and acting on all of them; folders that hold one folder shown as one row
 * ("src/components"); git status letters and ignored rows; a filter that opens the folders holding matches and
 * marks the match; draft rows for a new file or folder inside the folder being typed into; and drag and drop that
 * moves rows into folders and takes files from Finder, opening a folder you rest on. It shares Tree's row look
 * (`w-row`), and the library's parts for everything else: Menu for its actions, IconButton for its buttons, Field
 * for the filter and InlineRename for names.
 */

/**
 * A project's files and folders, like an editor's explorer. Clicking a folder opens or closes it and
 * selects it; clicking a file opens it. New files go into the selected folder. Right-click, the … button,
 * or Shift+F10 opens the actions for a row.
 */
export function FileTree({
  files,
  label,
  title,
  selected,
  defaultSelected,
  onSelect,
  onOpen,
  defaultCollapsed = [],
  selectedPaths,
  onSelectionChange,
  filterable = false,
  compact = true,
  onCreate,
  onRename,
  onDelete,
  onDeleteMany,
  onDuplicate,
  onMove,
  onDropFiles,
  onCopyPath,
  onReveal,
  onAddToChat,
  onUndo,
  onRedo,
}: FileTreeProps) {
  const [innerSelected, setInnerSelected] = useState(defaultSelected ?? "");
  const current = selected ?? innerSelected;
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set(defaultCollapsed));
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftName, setDraftName] = useState("");
  const [menu, setMenu] = useState<{ path: string; at?: { x: number; y: number } } | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const dragging = useRef<string | null>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const root = useRef<HTMLDivElement>(null);
  const menuAnchor = useRef<HTMLElement | null>(null);

  const [innerSelection, setInnerSelection] = useState<readonly string[]>(
    defaultSelected ? [defaultSelected] : [],
  );
  // Without ⌘ or Shift, the selection is just the focused row, even when that is set from outside.
  const selection =
    selectedPaths ?? (innerSelection.includes(current) ? innerSelection : current ? [current] : []);
  const [filter, setFilter] = useState("");
  const query = filter.trim().toLowerCase();

  const setSelection = useCallback(
    (paths: readonly string[]) => {
      setInnerSelection(paths);
      onSelectionChange?.(paths);
    },
    [onSelectionChange],
  );
  const select = useCallback(
    (path: string) => {
      setInnerSelected(path);
      onSelect?.(path);
      setSelection(path ? [path] : []);
    },
    [onSelect, setSelection],
  );
  const setOpen = (path: string, open: boolean) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (open) next.delete(path);
      else next.add(path);
      return next;
    });

  // While filtering, every folder holding a match is open, whatever was collapsed.
  const isOpen = useCallback((path: string) => !!query || !collapsed.has(path), [query, collapsed]);

  const rows = useMemo(() => {
    const out: Row[] = [];
    const hasMatch = (n: FileNode): boolean =>
      n.name.toLowerCase().includes(query) || !!n.children?.some(hasMatch);
    const walk = (list: readonly FileNode[], base: string, depth: number) => {
      for (const top of sortNodes(list)) {
        if (query && !hasMatch(top)) continue;
        let node = top;
        let path = join(base, node.name);
        let label = node.name;
        // A folder whose only child is a folder joins it into one row.
        while (compact && node.children?.length === 1 && node.children[0]?.children) {
          node = node.children[0];
          path = join(path, node.name);
          label = `${label}/${node.name}`;
        }
        out.push({ node, path, depth, label });
        if (node.children && isOpen(path)) walk(node.children, path, depth + 1);
      }
    };
    walk(files, "", 0);
    return out;
  }, [files, isOpen, query, compact]);

  // Every folder in the project, and whether any visible one is open: the header offers to collapse them all
  // while any is open, and to expand them all once none is.
  const allFolders = useMemo(() => {
    const out: string[] = [];
    const walk = (list: readonly FileNode[], base: string) => {
      for (const n of list)
        if (n.children) {
          out.push(join(base, n.name));
          walk(n.children, join(base, n.name));
        }
    };
    walk(files, "");
    return out;
  }, [files]);
  const anyOpen = rows.some((r) => r.node.children && !collapsed.has(r.path));
  /** The nearest row at or above a path: inside a compact chain, that is the chain's row. */
  const rowAtOrAbove = (path: string) => {
    for (let p = path; p; p = parentOf(p)) {
      const row = rows.find((r) => r.path === p);
      if (row) return row;
    }
    return undefined;
  };
  /** Paths from one row to another, in the order shown. */
  const range = (from: string, to: string) => {
    const a = rows.findIndex((r) => r.path === from);
    const b = rows.findIndex((r) => r.path === to);
    if (a < 0 || b < 0) return [to];
    return rows.slice(Math.min(a, b), Math.max(a, b) + 1).map((r) => r.path);
  };
  const extendTo = (path: string) => {
    setInnerSelected(path);
    onSelect?.(path);
    setSelection(range(current || path, path));
  };
  const many = selection.length > 1;

  const focusRow = (path: string) =>
    requestAnimationFrame(() =>
      root.current?.querySelector<HTMLElement>(`[data-path="${CSS.escape(path)}"]`)?.focus(),
    );
  /** The folder new things go into: the selected folder, or the selected file's folder. */
  const targetFolder = () => {
    const node = current ? findFile(files, current) : undefined;
    return node?.children ? current : parentOf(current);
  };

  const startCreate = (kind: "file" | "folder", folder = targetFolder()) => {
    if (folder) setOpen(folder, true);
    setDraft({ kind, folder });
    setDraftName("");
    setMenu(null);
  };
  const startRename = (path: string) => {
    if (!onRename) return;
    setDraft({ kind: "rename", path });
    setDraftName(nameOf(path));
    setMenu(null);
  };
  const draftFolder = draft ? (draft.kind === "rename" ? parentOf(draft.path) : draft.folder) : "";
  const draftError = draft
    ? checkName(files, draftFolder, draftName, draft.kind === "rename" ? nameOf(draft.path) : undefined)
    : null;
  const commitDraft = () => {
    if (!draft) return;
    const name = draftName.trim();
    if (draft.kind === "rename") {
      if (!draftError && name !== nameOf(draft.path)) {
        onRename?.(draft.path, name);
        select(join(parentOf(draft.path), name));
      }
    } else if (!draftError) {
      onCreate?.(draft.folder, name, draft.kind);
      select(join(draft.folder, name));
      if (draft.kind === "file") onOpen?.(join(draft.folder, name));
    }
    setDraft(null);
  };

  const activate = (row: Row) => {
    select(row.path);
    if (row.node.children) setOpen(row.path, collapsed.has(row.path));
    else onOpen?.(row.path);
  };
  const onRowClick = (e: MouseEvent<HTMLDivElement>, row: Row) => {
    if (e.metaKey || e.ctrlKey) {
      // ⌘-click adds or removes the row, and opens nothing. Removing the focused row hands focus to the last
      // one still selected.
      if (selection.includes(row.path)) {
        const next = selection.filter((p) => p !== row.path);
        const lead = row.path === current ? (next[next.length - 1] ?? "") : current;
        if (lead !== current) {
          setInnerSelected(lead);
          onSelect?.(lead);
        }
        setSelection(next);
      } else {
        setInnerSelected(row.path);
        onSelect?.(row.path);
        setSelection([...selection, row.path]);
      }
    } else if (e.shiftKey && current) extendTo(row.path);
    else activate(row);
  };
  const remove = (path: string) => {
    if (many && selection.includes(path) && onDeleteMany) onDeleteMany(selection);
    else onDelete?.(path);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>, row: Row, index: number) => {
    if (draft) return;
    const isFolder = !!row.node.children;
    const open = isFolder && isOpen(row.path);
    const go = (target?: Row) => {
      if (!target) return;
      if (e.shiftKey) extendTo(target.path);
      else select(target.path);
      focusRow(target.path);
    };
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === "z" && (onUndo || onRedo)) {
      e.preventDefault();
      if (e.shiftKey) onRedo?.();
      else onUndo?.();
      return;
    }
    if (mod && e.key.toLowerCase() === "a") {
      e.preventDefault();
      setSelection(rows.map((r) => r.path));
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        go(rows[index + 1]);
        break;
      case "ArrowUp":
        go(rows[index - 1]);
        break;
      case "Escape":
        if (!many) return;
        setSelection([row.path]);
        break;
      case "Home":
        go(rows[0]);
        break;
      case "End":
        go(rows[rows.length - 1]);
        break;
      case "ArrowRight":
        if (isFolder && !open) setOpen(row.path, true);
        else if (open) go(rows[index + 1]);
        break;
      case "ArrowLeft":
        if (open) setOpen(row.path, false);
        else go(rowAtOrAbove(parentOf(row.path)));
        break;
      case "Enter":
      case " ":
        activate(row);
        break;
      case "F2":
        startRename(row.path);
        break;
      case "Delete":
      case "Backspace":
        if (e.key === "Backspace" && !e.metaKey) return;
        // With several rows selected, the key deletes all of them wherever focus is.
        if (many && onDeleteMany) onDeleteMany(selection);
        else onDelete?.(row.path);
        break;
      case "F10":
        if (!e.shiftKey) return;
        menuAnchor.current = e.currentTarget;
        setMenu({ path: row.path });
        break;
      case "ContextMenu":
        menuAnchor.current = e.currentTarget;
        setMenu({ path: row.path });
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  /* Dragging rows into folders, and files in from Finder. */
  const folderFor = (row?: Row) => (!row ? "" : row.node.children ? row.path : parentOf(row.path));
  const onDragOver = (e: DragEvent<HTMLElement>, row?: Row) => {
    const external = e.dataTransfer.types.includes("Files");
    if (!(dragging.current && onMove) && !(external && onDropFiles)) return;
    e.preventDefault();
    e.stopPropagation();
    const folder = folderFor(row);
    if (dropTarget !== folder) {
      setDropTarget(folder);
      clearTimeout(hoverTimer.current);
      // Resting on a closed folder opens it, so you can drop deeper.
      if (row?.node.children && collapsed.has(row.path))
        hoverTimer.current = setTimeout(() => setOpen(row.path, true), 600);
    }
  };
  const onDrop = (e: DragEvent<HTMLElement>, row?: Row) => {
    e.preventDefault();
    e.stopPropagation();
    clearTimeout(hoverTimer.current);
    const folder = folderFor(row);
    if (dragging.current) {
      // Dragging a selected row moves the whole selection, leaving out anything inside another moved folder.
      const moving = selection.includes(dragging.current) ? selection : [dragging.current];
      const tops = moving.filter((p) => !moving.some((q) => q !== p && p.startsWith(`${q}/`)));
      if (onMove) for (const p of tops) if (parentOf(p) !== folder && p !== folder) onMove(p, folder);
    } else if (e.dataTransfer.files.length && onDropFiles) onDropFiles(folder, e.dataTransfer.files);
    dragging.current = null;
    setDropTarget(null);
  };

  const openMenu = (e: MouseEvent<HTMLElement>, path: string, at?: { x: number; y: number }) => {
    e.preventDefault();
    e.stopPropagation();
    // Right-clicking inside a selection keeps it, so the menu acts on all of it.
    if (!(many && selection.includes(path))) select(path);
    menuAnchor.current = e.currentTarget;
    setMenu({ path, at });
  };
  const closeMenu = useCallback(() => setMenu(null), []);
  const hasActions = !!(
    onCreate ||
    onRename ||
    onDelete ||
    onDuplicate ||
    onCopyPath ||
    onReveal ||
    onAddToChat
  );

  const draftRow = (folder: string, depth: number) =>
    draft && draft.kind !== "rename" && draft.folder === folder ? (
      <div
        className="w-row w-file-draft"
        style={{ paddingLeft: `calc(var(--w-row-inset, 8px) + ${depth * 16}px)` }}
        key={`draft-${folder}`}
      >
        <span className="car" />
        <span className="ic">
          <FileIcon name={draftName || "file"} folder={draft.kind === "folder"} />
        </span>
        <InlineRename
          label={draft.kind === "folder" ? "New folder name" : "New file name"}
          defaultValue=""
          value={draftName}
          onValueChange={setDraftName}
          validate={() => (draftName ? draftError : null)}
          onCommit={commitDraft}
          onCancel={() => setDraft(null)}
        />
      </div>
    ) : null;

  const tabStop = rows.some((r) => r.path === current) ? current : rows[0]?.path;
  const menuNode = menu ? findFile(files, menu.path) : undefined;

  return (
    <div className="w-files">
      {title && (
        <PanelHead variant="bar">
          <span className="w-t-label">{title}</span>
          <span className="sp" />
          {onCreate && (
            <>
              <IconButton icon="file-plus" size="sm" label="New file" onClick={() => startCreate("file")} />
              <IconButton
                icon="folder-plus"
                size="sm"
                label="New folder"
                onClick={() => startCreate("folder")}
              />
            </>
          )}
          {anyOpen ? (
            <IconButton
              icon="chevrons-down-up"
              size="sm"
              label="Collapse all folders"
              onClick={() => setCollapsed(new Set(allFolders))}
            />
          ) : (
            <IconButton
              icon="chevrons-up-down"
              size="sm"
              label="Expand all folders"
              onClick={() => setCollapsed(new Set())}
            />
          )}
        </PanelHead>
      )}
      {filterable && (
        <Field
          icon="search"
          wrapClassName="w-files-filter"
          aria-label="Filter files by name"
          placeholder="Filter"
          value={filter}
          spellCheck={false}
          onChange={(e) => setFilter(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && filter) {
              e.stopPropagation();
              setFilter("");
            }
            if (e.key === "ArrowDown" && rows[0]) {
              e.preventDefault();
              select(rows[0].path);
              focusRow(rows[0].path);
            }
          }}
          trailing={
            filter ? (
              <IconButton icon="close" size="sm" label="Clear filter" onClick={() => setFilter("")} />
            ) : undefined
          }
        />
      )}
      {/* The tree takes drops and right-clicks on its empty space; its rows are the focusable items. */}
      {/* eslint-disable-next-line jsx-a11y/interactive-supports-focus */}
      <div
        ref={root}
        role="tree"
        aria-label={label}
        aria-multiselectable
        className={cx("w-files-tree", dropTarget === "" && "drop")}
        onDragOver={(e) => onDragOver(e)}
        onDrop={(e) => onDrop(e)}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropTarget(null);
        }}
        onContextMenu={(e) => {
          // Right-click on empty space: actions for the root.
          if (e.target === e.currentTarget && onCreate) openMenu(e, "", { x: e.clientX, y: e.clientY });
        }}
      >
        {draftRow("", 0)}
        {rows.map((row, index) => {
          const { node, path, depth } = row;
          const isFolder = !!node.children;
          const open = isFolder && isOpen(path);
          const on = selection.includes(path);
          const renaming = draft?.kind === "rename" && draft.path === path;
          const status = node.status ? STATUS[node.status] : null;
          return [
            <div
              key={path}
              role="treeitem"
              data-path={path}
              tabIndex={path === tabStop ? 0 : -1}
              aria-selected={on}
              aria-level={depth + 1}
              aria-expanded={isFolder ? open : undefined}
              draggable={!!onMove && !renaming}
              className={cx(
                "w-row w-file",
                on && "on",
                dropTarget === path && "drop",
                node.status && `st-${node.status}`,
                node.ignored && "ignored",
              )}
              style={{ paddingLeft: `calc(var(--w-row-inset, 8px) + ${depth * 16}px)` }}
              onClick={(e) => !renaming && onRowClick(e, row)}
              onKeyDown={(e) => onKeyDown(e, row, index)}
              onContextMenu={(e) => hasActions && openMenu(e, path, { x: e.clientX, y: e.clientY })}
              onDragStart={(e) => {
                dragging.current = path;
                dragGhost(e, many && selection.includes(path) ? `${selection.length} items` : row.label);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", path);
              }}
              onDragEnd={() => {
                dragging.current = null;
                setDropTarget(null);
              }}
              onDragOver={(e) => onDragOver(e, row)}
              onDrop={(e) => onDrop(e, row)}
            >
              <span className="car">
                {isFolder && <Icon name={open ? "chevron-down" : "chevron-right"} size={12} />}
              </span>
              <span className="ic">
                <FileIcon name={node.name} folder={isFolder} open={open} />
              </span>
              {renaming ? (
                <InlineRename
                  label={`Rename ${node.name}`}
                  defaultValue={node.name}
                  value={draftName}
                  onValueChange={setDraftName}
                  validate={() => draftError}
                  select={isFolder ? "all" : "stem"}
                  onCommit={commitDraft}
                  onCancel={() => {
                    setDraft(null);
                    focusRow(path);
                  }}
                />
              ) : (
                <span className="nm" title={node.ignored ? `${row.label} is ignored by git` : undefined}>
                  {marked(row.label, query)}
                </span>
              )}
              {status && !renaming && (
                <span className="gs" title={`${node.name} is ${status[1]}`} aria-label={status[1]}>
                  {status[0]}
                </span>
              )}
              {hasActions && !renaming && (
                <IconButton
                  icon="ellipsis"
                  size="xs"
                  reveal="hover"
                  shown={on}
                  tabIndex={-1}
                  label={`Actions for ${node.name}`}
                  onClick={(e) => openMenu(e, path)}
                />
              )}
            </div>,
            isFolder && open ? draftRow(path, depth + 1) : null,
          ];
        })}
        {rows.length === 0 && !draft && (
          <div className="w-files-none">{query ? `Nothing matches “${filter.trim()}”` : "No files yet"}</div>
        )}
      </div>

      {menu && (
        <Menu
          anchor={menuAnchor}
          at={menu.at}
          onClose={closeMenu}
          label={
            menu.path
              ? many && selection.includes(menu.path)
                ? `Actions for ${selection.length} items`
                : `Actions for ${nameOf(menu.path)}`
              : "Project"
          }
        >
          {(!menu.path || menuNode?.children) && onCreate && (
            <>
              <MenuItem
                id="new-file"
                icon="file-plus"
                label="New file"
                onSelect={() => startCreate("file", menu.path)}
              />
              <MenuItem
                id="new-folder"
                icon="folder-plus"
                label="New folder"
                onSelect={() => startCreate("folder", menu.path)}
              />
              {menu.path && <hr />}
            </>
          )}
          {menu.path && (
            <>
              {!menuNode?.children && onOpen && (
                <MenuItem id="open" icon="external" label="Open" onSelect={() => onOpen(menu.path)} />
              )}
              {onAddToChat && (
                <MenuItem
                  id="chat"
                  icon="at-sign"
                  label="Add to chat"
                  onSelect={() => onAddToChat(menu.path)}
                />
              )}
              {onRename && (
                <MenuItem
                  id="rename"
                  icon="pencil"
                  label="Rename"
                  shortcut="F2"
                  onSelect={() => startRename(menu.path)}
                />
              )}
              {onDuplicate && (
                <MenuItem
                  id="duplicate"
                  icon="files"
                  label="Duplicate"
                  onSelect={() => onDuplicate(menu.path)}
                />
              )}
              {onCopyPath && (
                <MenuItem
                  id="copy-path"
                  icon="clipboard"
                  label="Copy path"
                  onSelect={() => onCopyPath(menu.path)}
                />
              )}
              {onReveal && (
                <MenuItem
                  id="reveal"
                  icon="folder-search"
                  label="Reveal in Finder"
                  onSelect={() => onReveal(menu.path)}
                />
              )}
              {(onDelete || onDeleteMany) && (
                <>
                  <hr />
                  <MenuItem
                    id="delete"
                    icon="trash-2"
                    label={
                      many && selection.includes(menu.path) && onDeleteMany
                        ? `Delete ${selection.length} items`
                        : "Delete"
                    }
                    shortcut="⌘⌫"
                    danger
                    onSelect={() => remove(menu.path)}
                  />
                </>
              )}
            </>
          )}
        </Menu>
      )}
    </div>
  );
}
