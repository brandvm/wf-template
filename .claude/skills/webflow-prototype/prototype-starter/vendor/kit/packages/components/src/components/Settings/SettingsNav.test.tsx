import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Avatar } from "../Avatar/Avatar";
import { SettingsNav, type SettingsNavGroup } from "./SettingsNav";

const GROUPS: SettingsNavGroup[] = [
  {
    label: "Weftly",
    items: [
      { id: "general", label: "General", icon: "sliders" },
      { id: "files", label: "Files", icon: "folder" },
    ],
  },
  {
    label: "Clients",
    items: [{ id: "c1", label: "Example site", leading: <Avatar name="Example site" size="xs" /> }],
  },
];

describe("SettingsNav", () => {
  it("is a named nav with labelled groups, and marks the place shown", () => {
    render(<SettingsNav label="Settings sections" groups={GROUPS} value="files" />);
    expect(screen.getByRole("navigation", { name: "Settings sections" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Clients" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Files" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "General" })).not.toHaveAttribute("aria-current");
  });

  it("opens a place on click", async () => {
    const onValueChange = vi.fn();
    render(<SettingsNav label="Settings" groups={GROUPS} onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Example site" }));
    expect(onValueChange).toHaveBeenCalledWith("c1");
  });

  it("is one Tab stop; arrows move across groups and Enter opens", async () => {
    function Controlled() {
      const [v, setV] = useState("general");
      return <SettingsNav label="Settings" groups={GROUPS} value={v} onValueChange={setV} />;
    }
    render(
      <>
        <button type="button">before</button>
        <Controlled />
      </>,
    );
    screen.getByRole("button", { name: "before" }).focus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "General" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(screen.getByRole("button", { name: "Example site" })).toHaveFocus();
    // Moving doesn't open; Enter does.
    expect(screen.getByRole("button", { name: "General" })).toHaveAttribute("aria-current", "page");
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Example site" })).toHaveAttribute("aria-current", "page");
    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("button", { name: "General" })).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    expect(screen.getByRole("button", { name: "Example site" })).toHaveFocus();
    await userEvent.tab({ shift: true });
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Example site" })).toHaveFocus();
  });

  it("is a List as a nav: real presses choose, rows show their full name, and an avatar stays out of the name", async () => {
    const onValueChange = vi.fn();
    render(
      <SettingsNav label="Settings" groups={GROUPS} defaultValue="general" onValueChange={onValueChange} />,
    );
    const nav = screen.getByRole("navigation", { name: "Settings" });
    expect(nav).toHaveClass("w-list", "w-setnav");
    const example = screen.getByRole("button", { name: "Example site" });
    expect(example).toHaveClass("w-row");
    expect(example).toHaveAttribute("title", "Example site");
    await userEvent.setup().pointer([
      { keys: "[MouseLeft>]", target: example },
      { keys: "[/MouseLeft]", target: example },
    ]);
    expect(onValueChange).toHaveBeenCalledWith("c1");
    expect(example).toHaveAttribute("aria-current", "page");
    expect(example).toHaveClass("on");
  });
});
