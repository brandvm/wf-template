import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { checkClassName, ClassesPanel } from "./ClassesPanel";
import type { ClassUse, SiteClass } from "./types";

const CLASSES: SiteClass[] = [
  {
    name: "button",
    count: 14,
    combos: [
      { name: "is-primary", count: 6 },
      { name: "is-ghost", count: 0 },
    ],
  },
  { name: "section", count: 9 },
  { name: "old-banner", count: 0 },
];

const USES: Record<string, ClassUse[]> = {
  button: [
    { id: "u1", page: "/", element: "Link block · Get started" },
    { id: "u2", page: "/about", element: "Link block · Contact us" },
  ],
  "button.is-primary": [{ id: "u3", page: "/", element: "Link block · Get started" }],
};

const items = () => screen.getAllByRole("treeitem");

describe("checkClassName", () => {
  it("allows Webflow class names and explains the rest", () => {
    expect(checkClassName("hero_wrap", [])).toBeNull();
    expect(checkClassName("", [])).toBe("Give the class a name.");
    expect(checkClassName("2col", [])).toBe("Start with a letter.");
    expect(checkClassName("a.b", [])).toBe("Use letters, numbers, hyphens and underscores.");
    expect(checkClassName("Section", ["section"])).toBe("There's already a class called Section.");
  });
});

describe("ClassesPanel", () => {
  it("lists classes with counts, combos under their base, and hides unused ones", async () => {
    render(<ClassesPanel classes={CLASSES} />);
    expect(screen.getByRole("tree", { name: "Classes" })).toBeInTheDocument();
    expect(items().map((i) => i.getAttribute("aria-label"))).toEqual([
      "button, 14 uses",
      "is-primary, combo on button, 6 uses",
      "section, 9 uses",
    ]);
    expect(items()[1]).toHaveAttribute("aria-level", "2");
    expect(
      within(items()[1] as HTMLElement)
        .getByText("is-primary")
        .closest(".w-cls"),
    ).toHaveClass("combo");
    expect(screen.getByText("5 classes")).toBeInTheDocument();
    expect(screen.getByText("Show unused (2)")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("switch", { name: "Show unused" }));
    expect(items()).toHaveLength(5);
    expect(screen.getByRole("treeitem", { name: "old-banner, unused" })).toHaveTextContent("Unused");
  });

  it("searches by name, keeping a matching combo's base", async () => {
    render(<ClassesPanel classes={CLASSES} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Find a class" }), "primary");
    expect(items().map((i) => i.textContent)).toEqual(["button14", "is-primary6"]);
    await userEvent.clear(screen.getByRole("textbox", { name: "Find a class" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Find a class" }), "xyz");
    expect(screen.getByText("No classes match")).toBeInTheDocument();
  });

  it("selects a class and lists where it is used", async () => {
    const onShowUse = vi.fn();
    render(<ClassesPanel classes={CLASSES} usesOf={(k) => USES[k] ?? []} onShowUse={onShowUse} />);
    await userEvent.click(screen.getByRole("treeitem", { name: /^button/ }));
    expect(screen.getByRole("treeitem", { name: /^button/ })).toHaveAttribute("aria-selected", "true");
    const uses = screen.getByRole("region", { name: "Where button is used" });
    expect(uses).toHaveTextContent("Used on 2 elements");
    await userEvent.click(within(uses).getByRole("button", { name: /Contact us/ }));
    expect(onShowUse).toHaveBeenCalledWith(USES.button?.[1]);
    await userEvent.click(screen.getByRole("treeitem", { name: /^section/ }));
    expect(screen.getByRole("region", { name: "Where section is used" })).toHaveTextContent("Not used");
  });

  it("moves, opens and closes with the keyboard, as a tree", async () => {
    const onSelectedChange = vi.fn();
    render(<ClassesPanel classes={CLASSES} onSelectedChange={onSelectedChange} />);
    // The search, the switch, then the tree's one Tab stop.
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    const button = screen.getByRole("treeitem", { name: /^button/ });
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("treeitem", { name: /^button/ })).toHaveAttribute("aria-expanded", "false");
    expect(items()).toHaveLength(2);
    await userEvent.keyboard("{ArrowRight}");
    expect(items()).toHaveLength(3);
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("treeitem", { name: /^is-primary/ })).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("treeitem", { name: /^button/ })).toHaveFocus();
    await userEvent.keyboard("{End}");
    const section = screen.getByRole("treeitem", { name: /^section/ });
    expect(section).toHaveFocus();
    expect(section).toHaveAttribute("tabindex", "0");
    await userEvent.keyboard("{Enter}");
    expect(onSelectedChange).toHaveBeenCalledWith("section");
  });

  it("renames in place with F2, checks the name, and keeps the selection on the class", async () => {
    function Controlled() {
      const [classes, setClasses] = useState(CLASSES);
      const [sel, setSel] = useState<string | null>("button.is-primary");
      return (
        <>
          <ClassesPanel
            classes={classes}
            selected={sel}
            onSelectedChange={setSel}
            onRename={(key, name) =>
              setClasses((list) =>
                list.map((c) =>
                  key.startsWith(`${c.name}.`)
                    ? {
                        ...c,
                        combos: c.combos?.map((x) => (`${c.name}.${x.name}` === key ? { ...x, name } : x)),
                      }
                    : c.name === key
                      ? { ...c, name }
                      : c,
                ),
              )
            }
          />
          <output>{sel}</output>
        </>
      );
    }
    render(<Controlled />);
    const combo = screen.getByRole("treeitem", { name: /^is-primary/ });
    combo.focus();
    await userEvent.keyboard("{F2}");
    const input = screen.getByRole("textbox", { name: "New name for is-primary" });
    expect(input).toHaveFocus();
    await userEvent.clear(input);
    await userEvent.type(input, "is ghost");
    // Spaces become hyphens, and the name is taken by a sibling combo.
    expect(input).toHaveValue("is-ghost");
    expect(screen.getByRole("alert")).toHaveTextContent("There's already a class called is-ghost.");
    await userEvent.keyboard("{Enter}");
    expect(input).toBeInTheDocument();
    await userEvent.clear(input);
    await userEvent.type(input, "is-main{Enter}");
    expect(screen.getByRole("treeitem", { name: /^is-main/ })).toHaveFocus();
    expect(document.querySelector("output")).toHaveTextContent("button.is-main");
  });

  it("cancels a rename with Escape, and the pencil renames the selected class", async () => {
    const onRename = vi.fn();
    render(<ClassesPanel classes={CLASSES} onRename={onRename} defaultSelected="section" />);
    await userEvent.click(screen.getByRole("button", { name: "Rename section" }));
    const input = screen.getByRole("textbox", { name: "New name for section" });
    await userEvent.type(input, "-x{Escape}");
    expect(onRename).not.toHaveBeenCalled();
    expect(screen.queryByRole("textbox", { name: /New name/ })).not.toBeInTheDocument();
  });
});
