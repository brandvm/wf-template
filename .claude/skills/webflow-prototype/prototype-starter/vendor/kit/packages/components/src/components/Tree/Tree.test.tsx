import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { List } from "../List/List";
import { elementIcon } from "../../icons/elements";
import { IconButton } from "../IconButton/IconButton";
import { Tree, type TreeNode } from "./Tree";

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element, times = 1) {
  await userEvent.setup().pointer({ keys: "[MouseLeft]".repeat(times), target: el });
}

const NODES: TreeNode[] = [
  {
    id: "body",
    name: "Body",
    children: [
      { id: "hero", name: "section_hero", children: [{ id: "title", name: "hero_title" }] },
      { id: "reviews", name: "section_reviews" },
    ],
  },
];
const names = () => screen.getAllByRole("treeitem").map((r) => r.textContent);

describe("Tree", () => {
  it("shows every row open at first, with levels", () => {
    render(<Tree label="Layers" nodes={NODES} />);
    expect(names()).toEqual(["Body", "section_hero", "hero_title", "section_reviews"]);
    expect(screen.getByRole("treeitem", { name: "hero_title" })).toHaveAttribute("aria-level", "3");
  });

  it("collapses with ←, expands with →, and hides the rows inside", async () => {
    render(<Tree label="Layers" nodes={NODES} defaultSelected="hero" />);
    screen.getByRole("treeitem", { name: "section_hero" }).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(names()).toEqual(["Body", "section_hero", "section_reviews"]);
    expect(screen.getByRole("treeitem", { name: "section_hero" })).toHaveAttribute("aria-expanded", "false");
    await userEvent.keyboard("{ArrowRight}");
    expect(names()).toContain("hero_title");
  });

  it("selects with the arrow keys and on click", async () => {
    const onSelect = vi.fn();
    render(<Tree label="Layers" nodes={NODES} defaultSelected="body" onSelect={onSelect} />);
    screen.getByRole("treeitem", { name: "Body" }).focus();
    await userEvent.keyboard("{ArrowDown}{End}");
    await userEvent.click(screen.getByRole("treeitem", { name: "hero_title" }));
    expect(onSelect.mock.calls.map(([id]) => id)).toEqual(["hero", "reviews", "title"]);
  });
});

describe("Tree editing", () => {
  it("renames in place from a double-click and from F2, and drops an unchanged or cancelled name", async () => {
    const onRename = vi.fn();
    render(<Tree label="Layers" nodes={NODES} onRename={onRename} />);
    await press(screen.getByRole("treeitem", { name: "section_reviews" }), 2);
    const field = screen.getByRole("textbox", { name: "Rename section_reviews" });
    expect(field).toHaveFocus();
    await userEvent.keyboard("{Control>}a{/Control}section_faq{Enter}");
    expect(onRename).toHaveBeenLastCalledWith("reviews", "section_faq");
    screen.getByRole("treeitem", { name: "Body" }).focus();
    await userEvent.keyboard("{F2}{Escape}");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(onRename).toHaveBeenCalledOnce();
  });

  it("shows a row's actions, which a real press runs without choosing the row", async () => {
    const onSelect = vi.fn();
    const onHide = vi.fn();
    render(
      <Tree
        label="Layers"
        nodes={NODES}
        onSelect={onSelect}
        actions={(node) => (
          <IconButton
            icon="eye"
            size="xs"
            reveal="hover"
            tabIndex={-1}
            label={`Hide ${node.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onHide(node.id);
            }}
          />
        )}
      />,
    );
    const hide = screen.getByRole("button", { name: "Hide hero_title" });
    expect(hide).toHaveClass("w-ib", "xs", "reveal");
    await press(hide);
    expect(onHide).toHaveBeenCalledWith("title");
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("reorders by dragging (before, after or inside) and with Option and the arrow keys", async () => {
    const onMove = vi.fn();
    const onNudge = vi.fn();
    render(<Tree label="Layers" nodes={NODES} onMove={onMove} onNudge={onNudge} />);
    const from = screen.getByRole("treeitem", { name: "section_reviews" });
    const to = screen.getByRole("treeitem", { name: "hero_title" });
    const dataTransfer = { setData: () => {}, effectAllowed: "" };
    fireEvent.dragStart(from, { dataTransfer });
    expect(from).toHaveClass("drag");
    // jsdom has no layout, so the pointer is never in a row's top or bottom quarter: the drop lands inside.
    fireEvent.dragOver(to, { dataTransfer, clientY: 0 });
    expect(to).toHaveClass("drop-inside");
    fireEvent.drop(to, { dataTransfer });
    expect(onMove).toHaveBeenLastCalledWith("reviews", "title", "inside");
    expect(from).not.toHaveClass("drag");
    from.focus();
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    expect(onNudge).toHaveBeenCalledWith("reviews", -1);
  });
});

describe("element icons", () => {
  it("gives every semantic HTML5 element its own icon and anything else the generic box", () => {
    const semantic = [
      "header",
      "nav",
      "main",
      "section",
      "article",
      "aside",
      "footer",
      "figure",
      "figcaption",
    ];
    const semantic2 = ["details", "summary", "dialog", "time", "mark", "address", "search", "hgroup", "menu"];
    for (const tag of [...semantic, ...semantic2]) expect(elementIcon(tag), tag).not.toBe("box");
    expect(elementIcon("H2")).toBe("heading-2");
    expect(elementIcon("my-widget")).toBe("box");
    expect(elementIcon("")).toBe("box");
  });
});

describe("List", () => {
  it("selects with click and arrows and does not wrap", async () => {
    const onValueChange = vi.fn();
    render(
      <List
        label="Pages"
        defaultValue="home"
        onValueChange={onValueChange}
        items={[
          { id: "home", name: "Home", hint: "/" },
          { id: "pricing", name: "Pricing", hint: "/pricing" },
        ]}
      />,
    );
    screen.getByRole("option", { name: /Home/ }).focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(screen.getByRole("option", { name: /Pricing/ })).toHaveAttribute("aria-selected", "true");
    expect(onValueChange.mock.calls.map(([id]) => id)).toEqual(["pricing", "pricing"]);
  });
});
