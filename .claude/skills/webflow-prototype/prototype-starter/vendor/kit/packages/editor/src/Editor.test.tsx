import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { InsertPanel, ResizeBox, ZoomControl, resizeRect } from "./Canvas";
import { Layers, moveLayer, nudgeLayer, type LayerNode } from "./Layers";
import { HistoryList, LayoutEditor, PropsForm, SpacingEditor, TokenFill, type Layout } from "./Properties";

const RECT = { x: 100, y: 100, width: 200, height: 100 };

describe("resizeRect and ResizeBox", () => {
  it("keeps the opposite edge still when a handle is dragged", () => {
    expect(resizeRect(RECT, "se", 20, 10)).toEqual({ x: 100, y: 100, width: 220, height: 110 });
    expect(resizeRect(RECT, "nw", 20, 10)).toEqual({ x: 120, y: 110, width: 180, height: 90 });
    expect(resizeRect(RECT, "move", -5, 5)).toEqual({ x: 95, y: 105, width: 200, height: 100 });
  });

  it("never goes below the minimum size, and does not drift when it stops", () => {
    expect(resizeRect(RECT, "w", 500, 0, 40)).toEqual({ x: 260, y: 100, width: 40, height: 100 });
    expect(resizeRect(RECT, "e", -500, 0, 40)).toEqual({ x: 100, y: 100, width: 40, height: 100 });
  });

  it("moves with arrows and resizes with Alt+arrows", async () => {
    const onChange = vi.fn();
    render(<ResizeBox rect={RECT} onChange={onChange} label="section_hero" />);
    screen.getByRole("group", { name: /section_hero, 200 by 100/ }).focus();
    await userEvent.keyboard("{ArrowRight}{Shift>}{ArrowDown}{/Shift}{Alt>}{ArrowRight}{/Alt}");
    expect(onChange.mock.calls.map(([r]) => r)).toEqual([
      { ...RECT, x: 101 },
      { ...RECT, y: 110 },
      { ...RECT, width: 201 },
    ]);
  });
});

describe("ZoomControl and InsertPanel", () => {
  it("steps through zoom stops and resets to 100%", async () => {
    const onZoomChange = vi.fn();
    render(<ZoomControl zoom={110} onZoomChange={onZoomChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    await userEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    await userEvent.click(screen.getByRole("button", { name: /Zoom 110%/ }));
    expect(onZoomChange.mock.calls.map(([z]) => z)).toEqual([125, 100, 100]);
  });

  it("filters blocks and inserts the one clicked", async () => {
    const onInsert = vi.fn();
    render(
      <InsertPanel
        onInsert={onInsert}
        groups={[
          { title: "Layout", blocks: [{ id: "section", name: "Section", icon: "panel-top" }] },
          { title: "Content", blocks: [{ id: "heading", name: "Heading", icon: "heading" }] },
        ]}
      />,
    );
    await userEvent.type(screen.getByRole("textbox", { name: "Find a block" }), "head");
    expect(screen.queryByRole("button", { name: "Section" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Heading" }));
    expect(onInsert).toHaveBeenCalledWith("heading");
  });
});

describe("property editors", () => {
  it("edits one side of the spacing and never lets padding go negative", async () => {
    const onChange = vi.fn();
    const zero = { top: 0, right: 0, bottom: 0, left: 0 };
    render(<SpacingEditor value={{ margin: zero, padding: zero }} onChange={onChange} />);
    screen.getByRole("textbox", { name: "padding top" }).focus();
    await userEvent.keyboard("{ArrowDown}{Shift>}{ArrowUp}{/Shift}");
    screen.getByRole("textbox", { name: "margin left" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(onChange.mock.calls.map(([v]) => [v.padding.top, v.margin.left])).toEqual([
      [0, 0],
      [10, 0],
      [0, -1],
    ]);
  });

  it("shows only the layout controls that apply", async () => {
    function Example() {
      const [layout, setLayout] = useState<Layout>({
        display: "block",
        direction: "row",
        align: "start",
        justify: "start",
        gap: 0,
        columns: 2,
      });
      return <LayoutEditor value={layout} onChange={setLayout} />;
    }
    render(<Example />);
    expect(screen.queryByRole("spinbutton", { name: "Gap" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Flex" }));
    expect(screen.getByRole("tablist", { name: "Direction" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Grid" }));
    expect(screen.getByRole("spinbutton", { name: "Columns" })).toBeInTheDocument();
    expect(screen.queryByRole("tablist", { name: "Direction" })).not.toBeInTheDocument();
  });

  it("detaches a token into its own colour, so nothing jumps", async () => {
    const onChange = vi.fn();
    render(
      <TokenFill
        label="Text colour"
        value="brand/blue"
        onChange={onChange}
        tokens={[{ name: "brand/blue", value: "#007AFF" }]}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /Text colour token/ }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Custom" }));
    expect(onChange).toHaveBeenCalledWith("#007AFF");
  });

  it("builds a control for each kind of prop", async () => {
    const onChange = vi.fn();
    render(
      <PropsForm
        onChange={onChange}
        values={{ title: "Hello", columns: 3, featured: false, size: "md" }}
        schema={[
          { name: "title", type: "string" },
          { name: "columns", type: "number", min: 1, max: 6 },
          { name: "featured", type: "boolean" },
          { name: "size", type: "enum", options: ["sm", "md", "lg"] },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole("switch", { name: "featured" }));
    await userEvent.click(screen.getByRole("tab", { name: "lg" }));
    screen.getByRole("spinbutton", { name: "columns" }).focus();
    await userEvent.keyboard("{ArrowUp}");
    expect(onChange.mock.calls).toEqual([
      ["featured", true],
      ["size", "lg"],
      ["columns", 4],
    ]);
  });

  it("binds a prop to a content field from its dot", async () => {
    const onBind = vi.fn();
    render(
      <PropsForm
        schema={[{ name: "heading", type: "string" }]}
        values={{ heading: "Hello" }}
        onChange={() => {}}
        sources={[{ id: "post.title", label: "post.title", kind: "content", type: "string" }]}
        onBind={onBind}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Bind heading" }));
    // The sources are a Menu: its items are menuitems (menuitemradio while one is bound).
    await userEvent.click(screen.getByText("post.title").closest("button") as HTMLElement);
    expect(onBind).toHaveBeenCalledWith("heading", "post.title");
  });

  it("jumps to a step in the history", async () => {
    const onJump = vi.fn();
    render(
      <HistoryList
        current={1}
        onJump={onJump}
        entries={[
          { id: "1", label: "Opened the page" },
          { id: "2", label: "Changed padding" },
          { id: "3", label: "Renamed layer" },
        ]}
      />,
    );
    expect(screen.getByRole("option", { name: /Changed padding/ })).toHaveAttribute("aria-selected", "true");
    await userEvent.click(screen.getByRole("option", { name: /Opened the page/ }));
    expect(onJump).toHaveBeenCalledWith(0);
  });
});

const TREE: LayerNode[] = [
  { id: "header", name: "Header", tag: "header" },
  { id: "main", name: "Main", tag: "main", children: [{ id: "hero", name: "Hero", tag: "section" }] },
  { id: "footer", name: "Footer", tag: "footer" },
];
const ids = (nodes: readonly LayerNode[]): unknown[] =>
  nodes.map((n) => (n.children ? [n.id, ids(n.children)] : n.id));

describe("Layers", () => {
  it("moves a layer before, after and inside another", () => {
    expect(ids(moveLayer(TREE, "footer", "header", "before"))).toEqual([
      "footer",
      "header",
      ["main", ["hero"]],
    ]);
    expect(ids(moveLayer(TREE, "header", "hero", "after"))).toEqual([["main", ["hero", "header"]], "footer"]);
    expect(ids(moveLayer(TREE, "footer", "main", "inside"))).toEqual([
      "header",
      ["main", ["hero", "footer"]],
    ]);
  });

  it("refuses to move a layer into itself or its own child", () => {
    expect(moveLayer(TREE, "main", "hero", "inside")).toBe(TREE);
    expect(moveLayer(TREE, "main", "main", "before")).toBe(TREE);
  });

  it("nudges among siblings and stops at the ends", () => {
    expect(ids(nudgeLayer(TREE, "footer", -1))).toEqual(["header", "footer", ["main", ["hero"]]]);
    expect(nudgeLayer(TREE, "header", -1)).toBe(TREE);
  });

  it("renames with F2, hides, and moves with Alt+arrows", async () => {
    const onChange = vi.fn();
    render(<Layers label="Layers" nodes={TREE} onChange={onChange} selected="header" />);
    screen.getByRole("treeitem", { name: /Header/ }).focus();
    await userEvent.keyboard("{F2}");
    await userEvent.keyboard("{Control>}a{/Control}Top bar{Enter}");
    expect(ids(onChange.mock.lastCall?.[0])).toEqual(["header", ["main", ["hero"]], "footer"]);
    expect(onChange.mock.lastCall?.[0][0].name).toBe("Top bar");

    await userEvent.click(screen.getByRole("button", { name: "Hide Footer" }));
    expect(onChange.mock.lastCall?.[0][2].hidden).toBe(true);

    screen.getByRole("treeitem", { name: /Header/ }).focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    expect(ids(onChange.mock.lastCall?.[0])).toEqual([["main", ["hero"]], "header", "footer"]);
  });

  it("drops a dragged layer where the pointer is", () => {
    const onChange = vi.fn();
    render(<Layers label="Layers" nodes={TREE} onChange={onChange} />);
    const footer = screen.getByRole("treeitem", { name: /Footer/ });
    const header = screen.getByRole("treeitem", { name: /Header/ });
    const dataTransfer = { setData: () => {}, effectAllowed: "" };
    fireEvent.dragStart(footer, { dataTransfer });
    // jsdom has no layout, so the pointer is never in a row's top or bottom quarter: the drop lands inside.
    fireEvent.dragOver(header, { dataTransfer, clientY: 0 });
    fireEvent.drop(header, { dataTransfer });
    expect(onChange).toHaveBeenCalledOnce();
    expect(ids(onChange.mock.lastCall?.[0])).toEqual([
      ["header", ["footer"]],
      ["main", ["hero"]],
    ]);
  });
});

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

describe("parts built on the library", () => {
  it("locks a layer from its row action with a real press, without choosing the row", async () => {
    const onChange = vi.fn();
    const onSelect = vi.fn();
    render(<Layers label="Layers" nodes={TREE} onChange={onChange} onSelect={onSelect} />);
    const lock = screen.getByRole("button", { name: "Lock Main" });
    expect(lock).toHaveClass("w-ib", "xs", "reveal");
    await press(lock);
    expect(onChange.mock.lastCall?.[0][1].locked).toBe(true);
    expect(onSelect).not.toHaveBeenCalled();
    const locked = [{ ...TREE[0], locked: true } as LayerNode];
    render(<Layers label="Locked" nodes={locked} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Unlock Header" })).toHaveAttribute("aria-pressed", "true");
  });

  it("dims a hidden layer and the layers inside it", () => {
    const hidden: LayerNode[] = [{ ...(TREE[1] as LayerNode), hidden: true }];
    render(<Layers label="Layers" nodes={hidden} onChange={() => {}} />);
    expect(screen.getByRole("treeitem", { name: /Hero/ })).toHaveClass("dim");
  });

  it("jumps to a history step with a real press and moves focus with the arrows without jumping", async () => {
    const onJump = vi.fn();
    render(
      <HistoryList
        current={2}
        onJump={onJump}
        entries={[
          { id: "1", label: "Opened the page" },
          { id: "2", label: "Changed padding" },
          { id: "3", label: "Renamed layer" },
          { id: "4", label: "Moved the hero" },
        ]}
      />,
    );
    expect(screen.getByRole("option", { name: /Moved the hero/ })).toHaveClass("undone");
    screen.getByRole("option", { name: /Renamed layer/ }).focus();
    await userEvent.keyboard("{ArrowUp}");
    expect(screen.getByRole("option", { name: /Changed padding/ })).toHaveFocus();
    expect(onJump).not.toHaveBeenCalled();
    await press(screen.getByRole("option", { name: /Opened the page/ }));
    expect(onJump).toHaveBeenCalledWith(0);
  });

  it("resets the zoom to 100% with a real press", async () => {
    const onZoomChange = vi.fn();
    render(<ZoomControl zoom={150} onZoomChange={onZoomChange} />);
    const percent = screen.getByRole("button", { name: /Zoom 150%/ });
    expect(percent).toHaveClass("w-btn", "ghost");
    await press(percent);
    expect(onZoomChange).toHaveBeenCalledWith(100);
  });
});
