import type { MouseEvent } from "react";
import { cx } from "../../lib/cx";
import { IconButton } from "../IconButton/IconButton";
import { PanelHead } from "../Layout/Layout";
import { Dot } from "../Status/Status";
import { FileIcon } from "./FileTree";

export interface OpenEditor {
  path: string;
  /** Has changes that aren't saved: a dot shows until you point at it, then it's the close button. */
  dirty?: boolean;
  /** Opened with a single click and replaced by the next one, as editors do: shown in italics. */
  preview?: boolean;
}

export interface OpenEditorsProps {
  editors: readonly OpenEditor[];
  /** The path showing in the editor. */
  active?: string;
  onActivate: (path: string) => void;
  onClose: (path: string) => void;
  onCloseAll?: () => void;
  onSaveAll?: () => void;
  title?: string;
}

const split = (path: string) => {
  const at = path.lastIndexOf("/");
  return at < 0 ? { name: path, dir: "" } : { name: path.slice(at + 1), dir: path.slice(0, at) };
};

/**
 * The files open in the editor, above the file tree, like an editor's Open Editors list. Click to show one,
 * close one with its button or a middle click; Save all and Close all are in the header.
 */
export function OpenEditors({
  editors,
  active,
  onActivate,
  onClose,
  onCloseAll,
  onSaveAll,
  title = "Open editors",
}: OpenEditorsProps) {
  const dirty = editors.filter((e) => e.dirty).length;
  const close = (e: MouseEvent, path: string) => {
    e.stopPropagation();
    onClose(path);
  };
  return (
    <section className="w-openeds" aria-label={title}>
      <PanelHead variant="bar">
        <span className="w-t-label">{title}</span>
        {dirty > 0 && <span className="w-openeds-n">{dirty} unsaved</span>}
        <span className="sp" />
        {onSaveAll && (
          <IconButton icon="save" size="sm" label="Save all" disabled={dirty === 0} onClick={onSaveAll} />
        )}
        {onCloseAll && (
          <IconButton
            icon="copy-x"
            size="sm"
            label="Close all"
            disabled={editors.length === 0}
            onClick={onCloseAll}
          />
        )}
      </PanelHead>
      {editors.length === 0 ? (
        <p className="w-files-none">No files open</p>
      ) : (
        <ul className="w-openeds-list">
          {editors.map((ed) => {
            const { name, dir } = split(ed.path);
            return (
              <li
                key={ed.path}
                className={cx(
                  "w-row w-opened",
                  ed.path === active && "on",
                  ed.dirty && "dirty",
                  ed.preview && "preview",
                )}
              >
                {/* eslint-disable-next-line no-restricted-syntax -- the row's own open button, side by side with its Close (a List row is one button) */}
                <button
                  type="button"
                  data-w-part="row-open"
                  className="open"
                  aria-current={ed.path === active ? "true" : undefined}
                  onClick={() => onActivate(ed.path)}
                  onAuxClick={(e) => e.button === 1 && close(e, ed.path)}
                >
                  <FileIcon name={name} size={14} />
                  <span className="nm">{name}</span>
                  {dir && <span className="dir">{dir}</span>}
                  {ed.dirty && <span className="w-sr">, not saved</span>}
                </button>
                <IconButton
                  icon="close"
                  size="xs"
                  reveal="hover"
                  shown={ed.path === active && !ed.dirty}
                  idle={ed.dirty ? <Dot /> : undefined}
                  className="x"
                  label={`Close ${name}${ed.dirty ? ", not saved" : ""}`}
                  onClick={(e) => close(e, ed.path)}
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
