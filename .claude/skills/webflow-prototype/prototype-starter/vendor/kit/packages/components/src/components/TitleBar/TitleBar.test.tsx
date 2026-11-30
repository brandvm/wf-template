import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Teammates } from "../Avatar/Avatar";
import { TitleBar, Toolbar } from "./TitleBar";

describe("TitleBar", () => {
  it("opens the logo menu with Weftly's items and their shortcuts, and reports the choice", async () => {
    const onMenuSelect = vi.fn();
    render(<TitleBar onMenuSelect={onMenuSelect} />);
    const user = userEvent.setup();
    await user.pointer([
      { keys: "[MouseLeft>]", target: screen.getByRole("button", { name: "Weftly menu" }) },
      { keys: "[/MouseLeft]", target: screen.getByRole("button", { name: "Weftly menu" }) },
    ]);
    const items = screen.getAllByRole("menuitem").map((i) => i.querySelector(".tx")?.textContent);
    expect(items).toEqual([
      "Home",
      "Command palette",
      "Weftly settings",
      "Accounts",
      "Keyboard shortcuts",
      "Help",
      "Check for updates",
    ]);
    expect(screen.getByRole("menuitem", { name: /Home/ }).querySelector(".w-shortcut")).toHaveAttribute(
      "aria-label",
      "Command Shift H",
    );
    // One menu, never a menu inside a menu.
    expect(screen.getAllByRole("menu")).toHaveLength(1);
    const palette = screen.getByRole("menuitem", { name: /Command palette/ });
    await user.pointer([
      { keys: "[MouseLeft>]", target: palette },
      { keys: "[/MouseLeft]", target: palette },
    ]);
    expect(onMenuSelect).toHaveBeenCalledWith("palette");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Weftly menu" })).toHaveFocus();
  });

  it("puts a dot on the logo and on an item that waits", async () => {
    render(<TitleBar menuDot menu={[{ id: "updates", label: "Restart to update", dot: true }]} />);
    const logo = screen.getByRole("button", { name: "Weftly menu, an update is ready" });
    expect(logo).toHaveClass("dot");
    await userEvent.click(logo);
    expect(
      screen.getByRole("menuitem", { name: /Restart to update/ }).querySelector(".w-dot"),
    ).not.toBeNull();
  });

  it("holds the logo menu and the client tabs, with no hairline", () => {
    const { container } = render(<TitleBar tabs={<div>tabs</div>} />);
    const bar = container.querySelector(".w-titlebar") as HTMLElement;
    expect(bar.textContent).toBe("tabs");
    expect(bar.querySelectorAll(".w-bar-sep")).toHaveLength(0);
  });

  it("centres its controls on y 22: 6 px of padding over a content box as tall as a tab, flush with its foot", () => {
    const css = readFileSync(join(process.cwd(), "src/components/TitleBar/TitleBar.css"), "utf8");
    const rule = (selector: string) =>
      css.match(new RegExp(`\\n${selector.replace(/\./g, "\\.")} \\{([^}]*)\\}`))?.[1] ?? "";
    expect(rule(".w-titlebar")).toContain("height: var(--w-titlebar);");
    expect(rule(".w-titlebar")).toContain("padding-top: calc(var(--w-titlebar) - var(--w-tab-h));");
    expect(rule(".w-titlebar")).toContain("align-items: center;");
    // The toolbar (also a .w-titlebar) keeps its own middle: its padding shorthand resets the top.
    expect(rule(".w-toolbar")).toContain("padding: 0 var(--w-bar-end);");
    expect(css.indexOf("\n.w-toolbar {")).toBeGreaterThan(css.indexOf("\n.w-titlebar {"));
  });

  it("draws stand-in window buttons, leaves room for the real ones, or leaves no room", () => {
    const { container, rerender } = render(<TitleBar />);
    expect(container.querySelectorAll(".w-lights i")).toHaveLength(3);
    rerender(<TitleBar windowControls="native" />);
    expect(container.querySelector(".w-lights.native")).toBeEmptyDOMElement();
    rerender(<TitleBar windowControls="none" />);
    expect(container.querySelector(".w-lights")).toBeNull();
  });
});

describe("Toolbar", () => {
  it("holds the lenses at its left end, the lens's controls, then the right end, with hairlines between", () => {
    const { container } = render(
      <Toolbar lenses={<span>lenses</span>} right={<Teammates people={[{ name: "Sam", live: true }]} />}>
        <span>controls</span>
      </Toolbar>,
    );
    const bar = screen.getByRole("toolbar", { name: "Client" });
    expect(bar.textContent).toBe("lensescontrolsS");
    expect(bar.firstElementChild?.textContent).toBe("lenses");
    expect(container.querySelectorAll(".w-bar-sep")).toHaveLength(2);
  });

  it("without a lens's controls, still keeps the right end apart", () => {
    const { container } = render(<Toolbar lenses={<span>lenses</span>} right={<span>right</span>} />);
    expect(container.querySelectorAll(".w-bar-sep")).toHaveLength(1);
  });
});

describe("Teammates", () => {
  it("lists people who are saving first and says who is doing what", () => {
    render(<Teammates people={[{ name: "Ana" }, { name: "Sam", live: true }]} />);
    expect(screen.getAllByRole("listitem").map((p) => p.title)).toEqual(["Sam · saving now", "Ana · idle"]);
  });
});
