import { createContext, useContext } from "react";
import { MATERIAL_DEFAULTS, MATERIAL_EXTENSIONS, MATERIAL_FOLDERS, MATERIAL_NAMES } from "../icons/files";

/**
 * How file and folder icons are drawn. "colour" uses Material Icon Theme's per-type icons, as many VS Code
 * users have them; "mono" uses Weftly's own line icons in the text colour.
 */
export type FileIconTheme = "colour" | "mono";

export const FileIconThemeContext = createContext<FileIconTheme>("colour");
export const useFileIconTheme = () => useContext(FileIconThemeContext);

/** Material's icon id for a file: its exact name first, then its longest known extension (test.ts before ts). */
export function materialFileId(name: string): string {
  const lower = name.toLowerCase();
  const byName = MATERIAL_NAMES[lower];
  if (byName) return byName;
  // .env and its variants share the env icon, whether or not Material lists the exact name.
  if (lower.startsWith(".env"))
    return MATERIAL_NAMES[".env"] ?? MATERIAL_EXTENSIONS.env ?? MATERIAL_DEFAULTS.file;
  const parts = lower.split(".");
  for (let i = 1; i < parts.length; i++) {
    const hit = MATERIAL_EXTENSIONS[parts.slice(i).join(".")];
    if (hit) return hit;
  }
  return MATERIAL_DEFAULTS.file;
}

/** Material's icon id for a folder, open or closed. A leading dot or underscore is ignored (.github, _components). */
export function materialFolderId(name: string, open: boolean): string {
  const pair = MATERIAL_FOLDERS[name.toLowerCase().replace(/^[._]+/, "")];
  if (pair) return open ? pair[1] : pair[0];
  return open ? MATERIAL_DEFAULTS.folderOpen : MATERIAL_DEFAULTS.folder;
}
