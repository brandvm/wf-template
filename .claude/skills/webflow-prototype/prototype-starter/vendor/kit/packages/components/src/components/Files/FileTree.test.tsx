import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { materialFileId, materialFolderId } from "../../lib/fileIcons";
import { placeAtPoint } from "../../lib/placeAtPoint";
import { act, renderHook } from "@testing-library/react";
import { useFileHistory } from "./fileHistory";
import { FilePreview } from "./FilePreview";
import { checkName, fileOps, FileTree, type FileNode } from "./FileTree";
import { OpenEditors } from "./OpenEditors";

const FILES: FileNode[] = [
  { name: "package.json" },
  {
    name: "src",
    children: [
      { name: "pages", children: [{ name: "index.astro", status: "modified" }] },
      { name: "styles", children: [{ name: "global.css" }] },
    ],
  },
];
const names = () => screen.getAllByRole("treeitem").map((r) => r.querySelector(".nm")?.textContent);

/** The tree wired to the pure operations, as an app would wire it to the disk. */
function Managed({ onDelete }: { onDelete?: (path: string) => void }) {
  const [files, setFiles] = useState<readonly FileNode[]>(FILES);
  return (
    <FileTree
      label="Files"
      title="Files"
      files={files}
      onCreate={(folder, name, kind) => setFiles(fileOps.create(files, folder, name, kind))}
      onRename={(path, name) => setFiles(fileOps.rename(files, path, name))}
      onDuplicate={(path) => setFiles(fileOps.duplicate(files, path))}
      onMove={(path, to) => setFiles(fileOps.move(files, path, to))}
      onDelete={(path) => {
        onDelete?.(path);
        setFiles(fileOps.remove(files, path));
      }}
    />
  );
}

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

describe("FileTree on the library's parts", () => {
  it("draws its header actions as IconButtons that work with a real press", async () => {
    render(<Managed />);
    const collapse = screen.getByRole("button", { name: "Collapse all folders" });
    expect(collapse).toHaveClass("w-ib", "sm");
    await press(collapse);
    expect(names()).toEqual(["src", "package.json"]);
    await press(screen.getByRole("button", { name: "Expand all folders" }));
    expect(names()).toContain("global.css");
    await press(screen.getByRole("button", { name: "New folder" }));
    expect(screen.getByRole("textbox", { name: "New folder name" })).toHaveFocus();
  });

  it("opens a row's actions from its revealed button as a Menu, focused, that closes on a choice", async () => {
    render(<Managed />);
    const more = screen.getByRole("button", { name: "Actions for global.css" });
    expect(more).toHaveClass("w-ib", "xs", "reveal");
    await press(more);
    const menu = screen.getByRole("menu", { name: "Actions for global.css" });
    expect(menu.querySelector('[role="menu"]')).toBeNull();
    expect(screen.getByRole("menuitem", { name: /Rename/ })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: /Duplicate/ })).toHaveFocus();
    await press(screen.getByRole("menuitem", { name: /Rename/ }));
    expect(menu).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Rename global.css" })).toHaveFocus();
  });

  it("opens the actions at the pointer on a right-click, and Escape closes them", async () => {
    render(<Managed />);
    fireEvent.contextMenu(screen.getByRole("treeitem", { name: /global\.css/ }), {
      clientX: 40,
      clientY: 60,
    });
    expect(screen.getByRole("menu", { name: "Actions for global.css" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("filters with a Field and clears it with its own button", async () => {
    render(<FileTree label="Files" files={FILES} filterable />);
    const field = screen.getByRole("textbox", { name: "Filter files by name" });
    expect(field.closest(".w-field")).not.toBeNull();
    await userEvent.type(field, "glob");
    expect(names()).toEqual(["src", "styles", "global.css"]);
    await press(screen.getByRole("button", { name: "Clear filter" }));
    expect(field).toHaveValue("");
    expect(names()).toContain("package.json");
  });
});

describe("FileTree", () => {
  it("opens and closes a folder when it is clicked, and selects it", async () => {
    const onSelect = vi.fn();
    render(<FileTree label="Files" files={FILES} onSelect={onSelect} />);
    expect(names()).toContain("index.astro");
    await userEvent.click(screen.getByRole("treeitem", { name: /^src/ }));
    expect(onSelect).toHaveBeenLastCalledWith("src");
    expect(screen.getByRole("treeitem", { name: /^src/ })).toHaveAttribute("aria-expanded", "false");
    expect(names()).toEqual(["src", "package.json"]);
    await userEvent.click(screen.getByRole("treeitem", { name: /^src/ }));
    expect(names()).toContain("index.astro");
  });

  it("opens a file on click and says what git thinks of it", async () => {
    const onOpen = vi.fn();
    render(<FileTree label="Files" files={FILES} onOpen={onOpen} />);
    await userEvent.click(screen.getByRole("treeitem", { name: /index\.astro/ }));
    expect(onOpen).toHaveBeenCalledWith("src/pages/index.astro");
    expect(screen.getByLabelText("modified")).toHaveTextContent("M");
  });

  it("creates a file in the selected folder, and refuses a name that is taken", async () => {
    render(<Managed />);
    await userEvent.click(screen.getByRole("treeitem", { name: /^styles/ }));
    await userEvent.click(screen.getByRole("treeitem", { name: /^styles/ }));
    await userEvent.click(screen.getByRole("button", { name: "New file" }));
    const field = screen.getByRole("textbox", { name: "New file name" });
    await userEvent.type(field, "global.css");
    expect(screen.getByRole("alert")).toHaveTextContent("“global.css” already exists here");
    await userEvent.clear(field);
    await userEvent.type(field, "tokens.css{Enter}");
    expect(screen.getByRole("treeitem", { name: /tokens\.css/ })).toHaveAttribute("aria-level", "3");
  });

  it("renames with F2, keeping the extension out of the selection", async () => {
    render(<Managed />);
    const row = screen.getByRole("treeitem", { name: /global\.css/ });
    row.focus();
    await userEvent.keyboard("{F2}");
    const field = screen.getByRole("textbox", { name: "Rename global.css" }) as HTMLInputElement;
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 6]);
    await userEvent.keyboard("site{Enter}");
    expect(names()).toContain("site.css");
  });

  it("offers the actions in a menu, and asks the app to delete", async () => {
    const onDelete = vi.fn();
    render(<Managed onDelete={onDelete} />);
    await userEvent.click(screen.getByRole("button", { name: "Actions for global.css" }));
    expect(screen.getAllByRole("menuitem").map((m) => m.textContent)).toEqual([
      "RenameF2",
      "Duplicate",
      "Delete",
    ]);
    // The delete shortcut is drawn with key icons and read as words.
    expect(screen.getByRole("img", { name: "Command Delete" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("menuitem", { name: /Duplicate/ }));
    expect(names()).toContain("global copy.css");
    screen.getByRole("treeitem", { name: /global copy\.css/ }).focus();
    await userEvent.keyboard("{Meta>}{Backspace}{/Meta}");
    expect(onDelete).toHaveBeenCalledWith("src/styles/global copy.css");
  });

  it("moves a file by dragging it onto a folder", () => {
    render(<Managed />);
    const dataTransfer = {
      setData: () => {},
      types: [] as string[],
      files: [] as unknown as FileList,
      effectAllowed: "",
    };
    fireEvent.dragStart(screen.getByRole("treeitem", { name: /index\.astro/ }), { dataTransfer });
    fireEvent.dragOver(screen.getByRole("treeitem", { name: /^styles/ }), { dataTransfer });
    fireEvent.drop(screen.getByRole("treeitem", { name: /^styles/ }), { dataTransfer });
    expect(screen.getByRole("treeitem", { name: /index\.astro/ })).toHaveAttribute("aria-level", "3");
    expect(names().indexOf("index.astro")).toBeGreaterThan(names().indexOf("styles"));
  });
});

describe("fileOps", () => {
  it("never moves a folder into itself, and names copies without clashes", () => {
    expect(fileOps.move(FILES, "src", "src/pages")).toBe(FILES);
    const once = fileOps.duplicate(FILES, "package.json");
    const twice = fileOps.duplicate(once, "package.json");
    expect(twice.map((f) => f.name)).toEqual([
      "package.json",
      "src",
      "package copy.json",
      "package copy 2.json",
    ]);
  });

  it("checks names", () => {
    expect(checkName(FILES, "", "")).toBe("Give it a name");
    expect(checkName(FILES, "", "a/b")).toMatch(/can't contain/);
    expect(checkName(FILES, "src", "pages")).toMatch(/already exists/);
    expect(checkName(FILES, "src", "pages", "pages")).toBeNull();
  });
});

describe("header toggle", () => {
  it("collapses all while any folder is open, then offers to expand all", async () => {
    render(<FileTree label="Files" title="Files" files={FILES} />);
    await userEvent.click(screen.getByRole("button", { name: "Collapse all folders" }));
    expect(names()).toEqual(["src", "package.json"]);
    await userEvent.click(screen.getByRole("button", { name: "Expand all folders" }));
    expect(names()).toContain("global.css");
    expect(screen.getByRole("button", { name: "Collapse all folders" })).toBeInTheDocument();
  });
});

describe("colour icons", () => {
  it("picks Material's icon by exact name, then the longest extension, then the default", () => {
    expect(materialFileId("Hero.astro")).toBe("astro");
    expect(materialFileId("astro.config.mjs")).toBe("astro-config");
    expect(materialFileId("package.json")).toBe("nodejs");
    expect(materialFileId("Button.test.tsx")).not.toBe(materialFileId("Button.tsx"));
    expect(materialFileId(".env.local")).toBe(materialFileId(".env"));
    expect(materialFileId("weird.zzz")).toBe("file");
  });

  it("knows folders by name, ignoring a leading dot or underscore", () => {
    expect(materialFolderId("components", false)).toBe("folder-components");
    expect(materialFolderId("_components", true)).toBe("folder-components-open");
    expect(materialFolderId("something", false)).toBe("folder");
  });
});

describe("placeAtPoint", () => {
  const menu = () => {
    const el = document.createElement("div");
    Object.defineProperty(el, "offsetWidth", { value: 200 });
    Object.defineProperty(el, "offsetHeight", { value: 300 });
    return el;
  };
  it("opens to the right of the pointer at its height, and to the left near the right edge", () => {
    Object.assign(globalThis, { innerWidth: 1000, innerHeight: 800 });
    const el = menu();
    placeAtPoint(el, 100, 200);
    expect([el.style.left, el.style.top]).toEqual(["102px", "200px"]);
    placeAtPoint(el, 900, 200);
    expect(el.style.left).toBe("698px");
  });
  it("moves up just enough near the bottom", () => {
    Object.assign(globalThis, { innerWidth: 1000, innerHeight: 800 });
    const el = menu();
    placeAtPoint(el, 100, 700);
    expect(el.style.top).toBe("492px");
  });
});

describe("FileTree: next list", () => {
  const TREE: FileNode[] = [
    { name: "dist", ignored: true, children: [{ name: "index.html" }] },
    {
      name: "src",
      children: [{ name: "components", children: [{ name: "Hero.astro" }, { name: "Nav.astro" }] }],
    },
    { name: "README.md" },
  ];

  it("joins a folder holding only one folder into one row, and dims ignored files", () => {
    render(<FileTree label="Files" files={TREE} />);
    expect(names()).toEqual(["dist", "index.html", "src/components", "Hero.astro", "Nav.astro", "README.md"]);
    expect(screen.getByRole("treeitem", { name: /dist/ })).toHaveClass("ignored");
    expect(screen.getByRole("treeitem", { name: /src\/components/ })).toHaveAttribute(
      "data-path",
      "src/components",
    );
  });

  it("selects with ⌘-click and Shift-click, and deletes the selection at once", async () => {
    const onDeleteMany = vi.fn();
    const onOpen = vi.fn();
    render(
      <FileTree label="Files" files={TREE} onOpen={onOpen} onDeleteMany={onDeleteMany} onDelete={() => {}} />,
    );
    const user = userEvent.setup();
    await user.click(screen.getByText("Hero.astro"));
    await user.keyboard("{Shift>}");
    await user.click(screen.getByText("README.md"));
    await user.keyboard("{/Shift}");
    const selected = () =>
      screen
        .getAllByRole("treeitem")
        .filter((r) => r.getAttribute("aria-selected") === "true")
        .map((r) => r.getAttribute("data-path"));
    expect(selected()).toEqual(["src/components/Hero.astro", "src/components/Nav.astro", "README.md"]);
    await user.keyboard("{Meta>}");
    await user.click(screen.getByText("Nav.astro"));
    await user.keyboard("{/Meta}");
    expect(selected()).toEqual(["src/components/Hero.astro", "README.md"]);
    expect(onOpen).toHaveBeenCalledTimes(1); // Only the plain click opened a file.
    await user.keyboard("{Meta>}{Backspace}{/Meta}");
    expect(onDeleteMany).toHaveBeenCalledWith(["src/components/Hero.astro", "README.md"]);
  });

  it("filters by name, keeping the folders that hold matches open", async () => {
    render(<FileTree label="Files" files={TREE} filterable defaultCollapsed={["src/components"]} />);
    const user = userEvent.setup();
    await user.type(screen.getByRole("textbox", { name: "Filter files by name" }), "hero");
    expect(names()).toEqual(["src/components", "Hero.astro"]);
    expect(screen.getByText("Hero", { selector: "mark" })).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "Filter files by name" }), "zzz");
    expect(screen.getByText("Nothing matches “herozzz”")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(names()).toEqual(["dist", "index.html", "src/components", "README.md"]);
  });

  it("undoes and redoes file actions with ⌘Z and ⇧⌘Z", async () => {
    const onUndo = vi.fn();
    const onRedo = vi.fn();
    render(<FileTree label="Files" files={TREE} onUndo={onUndo} onRedo={onRedo} />);
    const user = userEvent.setup();
    await user.click(screen.getByText("README.md"));
    await user.keyboard("{Meta>}z{/Meta}");
    await user.keyboard("{Meta>}{Shift>}z{/Shift}{/Meta}");
    expect(onUndo).toHaveBeenCalledOnce();
    expect(onRedo).toHaveBeenCalledOnce();
  });

  it("keeps a history of changes to the tree", () => {
    const { result } = renderHook(() => useFileHistory(TREE));
    act(() => result.current.apply(fileOps.remove(result.current.files, "README.md"), "Deleted README.md"));
    expect(result.current.files.map((n) => n.name)).toEqual(["dist", "src"]);
    let label: string | null = null;
    act(() => {
      label = result.current.undo();
    });
    expect(label).toBe("Deleted README.md");
    expect(result.current.files.map((n) => n.name)).toContain("README.md");
    expect(result.current.redoLabel).toBe("Deleted README.md");
    act(() => {
      result.current.redo();
    });
    expect(result.current.files.map((n) => n.name)).toEqual(["dist", "src"]);
    expect(result.current.undoLabel).toBe("Deleted README.md");
  });
});

describe("OpenEditors and FilePreview", () => {
  it("lists open files, marks unsaved ones, and closes them", async () => {
    const onClose = vi.fn();
    const onActivate = vi.fn();
    render(
      <OpenEditors
        editors={[{ path: "src/components/Hero.astro", dirty: true }, { path: "README.md" }]}
        active="README.md"
        onActivate={onActivate}
        onClose={onClose}
        onSaveAll={() => {}}
      />,
    );
    const user = userEvent.setup();
    expect(screen.getByText("1 unsaved")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close Hero.astro, not saved" }));
    expect(onClose).toHaveBeenCalledWith("src/components/Hero.astro");
    await user.click(screen.getByRole("button", { name: /^Hero\.astro/ }));
    expect(onActivate).toHaveBeenCalledWith("src/components/Hero.astro");
    expect(screen.getByRole("button", { name: /^README\.md/, current: true })).toBeInTheDocument();
  });

  it("previews images and says when a type has none", () => {
    const { rerender } = render(
      <FilePreview path="public/og.png" src="data:image/png;base64," size={48_000} />,
    );
    expect(screen.getByRole("img", { name: "og.png" })).toBeInTheDocument();
    expect(screen.getByText("47 KB · PNG")).toBeInTheDocument();
    rerender(<FilePreview path="public/hero.mp4" />);
    expect(screen.getByText("No preview for hero.mp4")).toBeInTheDocument();
  });
});
