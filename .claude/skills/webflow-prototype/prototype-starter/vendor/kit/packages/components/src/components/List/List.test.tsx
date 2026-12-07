import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { List } from "./List";

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

const PAGES = [
  { id: "home", name: "Home", hint: "/" },
  { id: "prices", name: "Price list", hint: "/prices" },
  { id: "contact", name: "Contact", icon: "file" as const },
];

describe("List", () => {
  it("picks with a real press, and the arrows move the selection", async () => {
    const onValueChange = vi.fn();
    render(<List label="Pages" items={PAGES} onValueChange={onValueChange} />);
    expect(screen.getByRole("listbox", { name: "Pages" })).toHaveClass("w-list");
    await press(screen.getByRole("option", { name: /Price list/ }));
    expect(onValueChange).toHaveBeenLastCalledWith("prices");
    screen.getByRole("option", { name: /Price list/ }).focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(onValueChange).toHaveBeenLastCalledWith("contact");
    expect(screen.getByRole("option", { name: /Contact/ })).toHaveFocus();
    expect(screen.getByRole("option", { name: /Contact/ })).toHaveAttribute("aria-selected", "true");
  });

  it("draws a leading part, a trailing part, a tooltip and a state class on its rows", () => {
    render(
      <List
        label="Routes"
        items={[
          {
            id: "blog",
            name: "/blog/[slug]",
            leading: <i data-testid="lead" />,
            trailing: <b data-testid="tag">Static</b>,
            title: "src/pages/blog/[slug].astro",
            className: "undone",
          },
        ]}
      />,
    );
    const row = screen.getByRole("option");
    expect(row).toHaveClass("w-row", "undone");
    expect(row).toHaveAttribute("title", "src/pages/blog/[slug].astro");
    expect(screen.getByTestId("lead").parentElement).toHaveClass("ic");
    expect(screen.getByTestId("tag")).toBeInTheDocument();
  });

  it("with selectOn activate, the arrows only move focus, and Enter or a press chooses", async () => {
    const onActivate = vi.fn();
    render(<List label="History" items={PAGES} value="home" selectOn="activate" onActivate={onActivate} />);
    const home = screen.getByRole("option", { name: /Home/ });
    home.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("option", { name: /Price list/ })).toHaveFocus();
    expect(home).toHaveAttribute("aria-selected", "true");
    expect(onActivate).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    expect(onActivate).toHaveBeenCalledWith("prices");
    await press(screen.getByRole("option", { name: /Contact/ }));
    expect(onActivate).toHaveBeenLastCalledWith("contact");
  });

  it("as a nav: labelled groups, buttons with the place shown marked current, one Tab stop", async () => {
    const onValueChange = vi.fn();
    render(
      <List
        as="nav"
        label="Settings sections"
        defaultValue="general"
        onValueChange={onValueChange}
        groups={[
          {
            label: "Weftly",
            items: [
              { id: "general", name: "General" },
              { id: "files", name: "Files" },
            ],
          },
          { label: "Clients", items: [{ id: "example-site", name: "Example site" }] },
        ]}
      />,
    );
    expect(screen.getByRole("navigation", { name: "Settings sections" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Clients" })).toBeInTheDocument();
    const general = screen.getByRole("button", { name: "General" });
    expect(general).toHaveAttribute("aria-current", "page");
    expect(general).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("button", { name: "Files" })).toHaveAttribute("tabindex", "-1");
    general.focus();
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("button", { name: "Example site" })).toHaveFocus();
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenCalledWith("example-site");
    await press(screen.getByRole("button", { name: "Files" }));
    expect(onValueChange).toHaveBeenLastCalledWith("files");
    expect(screen.getByRole("button", { name: "Files" })).toHaveAttribute("aria-current", "page");
  });

  it("as a list: rows that each do something, with no selection", async () => {
    const onActivate = vi.fn();
    render(<List as="list" label="Background tasks" items={PAGES} onActivate={onActivate} />);
    expect(screen.getByRole("list", { name: "Background tasks" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    await press(screen.getByRole("button", { name: /Price list/ }));
    expect(onActivate).toHaveBeenCalledWith("prices");
    expect(screen.getByRole("button", { name: /Price list/ })).not.toHaveAttribute("aria-current");
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("button", { name: /Contact/ })).toHaveFocus();
  });
});
