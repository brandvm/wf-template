import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DataTable, RouteList } from "../Project/Project";
import { fileIcon, FileTree } from "../Files/FileTree";
import { CodeView, DiffView, FileTabs, LogView, diffLines } from "./Code";

describe("diffLines", () => {
  it("marks what was added and removed, with line numbers on each side", () => {
    expect(diffLines("a\nb\nc", "a\nB\nc\nd")).toEqual([
      { kind: "same", text: "a", before: 1, after: 1 },
      { kind: "del", text: "b", before: 2 },
      { kind: "add", text: "B", after: 2 },
      { kind: "same", text: "c", before: 3, after: 3 },
      { kind: "add", text: "d", after: 4 },
    ]);
  });

  it("handles new and deleted files", () => {
    expect(diffLines("", "x\ny").map((l) => l.kind)).toEqual(["add", "add"]);
    expect(diffLines("x", "").map((l) => l.kind)).toEqual(["del"]);
    expect(diffLines("same", "same").every((l) => l.kind === "same")).toBe(true);
  });
});

describe("DiffView", () => {
  it("counts changes and collapses long unchanged runs", () => {
    const before = Array.from({ length: 12 }, (_, i) => `line ${i + 1}`).join("\n");
    const after = before.replace("line 12", "line twelve");
    render(<DiffView before={before} after={after} context={1} label="hero.css" />);
    const view = screen.getByRole("group", { name: "Changes to hero.css" });
    expect(view).toHaveTextContent("+1");
    expect(view).toHaveTextContent("−1");
    expect(view).toHaveTextContent("10 unchanged lines");
  });
});

describe("long lines", () => {
  const LONG = `<script src="https://example.com/${"a".repeat(300)}.js"></script>\nshort`;

  it("scroll sideways by default, and wrap with wrap", () => {
    const { rerender } = render(<CodeView code={LONG} label="Head code" />);
    const box = screen.getByLabelText("Head code");
    expect(box).toHaveClass("w-codeview");
    expect(box).not.toHaveClass("wrap");
    // Reachable from the keyboard, so it can be scrolled without a mouse.
    expect(box).toHaveAttribute("tabindex", "0");
    rerender(<CodeView code={LONG} label="Head code" wrap />);
    expect(screen.getByLabelText("Head code")).toHaveClass("wrap");
  });

  it("scroll the whole diff as one block, or wrap it", () => {
    const { rerender } = render(<DiffView before="short" after={LONG} label="Head code" />);
    const diff = screen.getByRole("group", { name: "Changes to Head code" });
    expect(diff).not.toHaveClass("wrap");
    // One scrolling block: a single <pre> holds every row, line numbers included.
    expect(diff.querySelectorAll("pre")).toHaveLength(1);
    expect(diff.querySelectorAll("pre .ln > i").length).toBeGreaterThan(0);
    rerender(<DiffView before="short" after={LONG} label="Head code" wrap />);
    expect(screen.getByRole("group", { name: "Changes to Head code" })).toHaveClass("wrap");
  });
});

describe("FileTree and FileTabs", () => {
  it("lists folders first and selects by path", async () => {
    const onSelect = vi.fn();
    render(
      <FileTree
        label="Files"
        onSelect={onSelect}
        files={[
          { name: "package.json" },
          { name: "src", children: [{ name: "pages", children: [{ name: "index.astro" }] }] },
        ]}
      />,
    );
    // src holds only pages, so the two show as one row, as editors do.
    expect(screen.getAllByRole("treeitem").map((r) => r.textContent)).toEqual([
      "src/pages",
      "index.astro",
      "package.json",
    ]);
    await userEvent.click(screen.getByRole("treeitem", { name: "index.astro" }));
    expect(onSelect).toHaveBeenCalledWith("src/pages/index.astro");
  });

  it("picks an icon from the extension", () => {
    expect([
      fileIcon("index.astro"),
      fileIcon("data.JSON"),
      fileIcon("hero.webp"),
      fileIcon("LICENSE"),
    ]).toEqual(["file-code", "file-json", "file-image", "file"]);
  });

  it("closes a tab without selecting it, and says when a file is unsaved", async () => {
    const onActiveChange = vi.fn();
    const onClose = vi.fn();
    render(
      <FileTabs
        label="Open files"
        active="a"
        onActiveChange={onActiveChange}
        onClose={onClose}
        tabs={[
          { id: "a", name: "index.astro", dirty: true },
          { id: "b", name: "hero.css" },
        ]}
      />,
    );
    expect(screen.getByRole("img", { name: "Unsaved changes" })).toBeInTheDocument();
    // Close is an IconButton row action: shown on the open tab, revealed on hover for the others.
    expect(screen.getByRole("button", { name: "Close index.astro" })).toHaveClass(
      "w-ib",
      "xs",
      "reveal",
      "shown",
    );
    expect(screen.getByRole("button", { name: "Close hero.css" })).not.toHaveClass("shown");
    const close = screen.getByRole("button", { name: "Close hero.css" });
    await userEvent.setup().pointer([
      { keys: "[MouseLeft>]", target: close },
      { keys: "[/MouseLeft]", target: close },
    ]);
    expect(onClose).toHaveBeenCalledWith("b");
    expect(onActiveChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("tab", { name: /hero.css/ }));
    expect(onActiveChange).toHaveBeenCalledWith("b");
  });
});

describe("LogView, RouteList, DataTable", () => {
  it("says so when there is no output", () => {
    render(<LogView label="Dev server" lines={[]} />);
    expect(screen.getByRole("log", { name: "Dev server" })).toHaveTextContent("No output yet");
  });

  it("selects a route", async () => {
    const onValueChange = vi.fn();
    render(
      <RouteList
        label="Routes"
        onValueChange={onValueChange}
        routes={[
          { path: "/", file: "src/pages/index.astro", kind: "static" },
          { path: "/blog/[slug]", file: "src/pages/blog/[slug].astro", kind: "server" },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole("option", { name: /blog/ }));
    expect(onValueChange).toHaveBeenCalledWith("/blog/[slug]");
    expect(screen.getByRole("option", { name: /blog/ })).toHaveTextContent("On request");
  });

  it("sorts by a column, then reverses, and opens a row", async () => {
    const onRowOpen = vi.fn();
    const rows = [
      { id: "blog", name: "blog", entries: 42 },
      { id: "authors", name: "authors", entries: 6 },
      { id: "docs", name: "docs", entries: 118 },
    ];
    render(
      <DataTable
        label="Collections"
        rows={rows}
        onRowOpen={onRowOpen}
        columns={[
          { key: "name", label: "Collection", sortable: true },
          { key: "entries", label: "Entries", align: "right", sortable: true },
        ]}
      />,
    );
    const names = () =>
      screen
        .getAllByRole("row")
        .slice(1)
        .map((r) => r.firstElementChild?.textContent);
    expect(names()).toEqual(["blog", "authors", "docs"]);
    await userEvent.click(screen.getByRole("button", { name: "Entries" }));
    expect(names()).toEqual(["authors", "blog", "docs"]);
    await userEvent.click(screen.getByRole("button", { name: "Entries" }));
    expect(names()).toEqual(["docs", "blog", "authors"]);
    await userEvent.click(screen.getByText("docs"));
    expect(onRowOpen).toHaveBeenCalledWith(rows[2]);
  });
});
