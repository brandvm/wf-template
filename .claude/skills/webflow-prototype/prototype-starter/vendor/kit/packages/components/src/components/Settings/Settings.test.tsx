import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Switch } from "../Switch/Switch";
import {
  ScopeSwitch,
  SettingRow,
  SettingsPage,
  type SettingSource,
  type SettingsPageSection,
} from "./Settings";

describe("SettingRow", () => {
  it("is a named group with its description, control and source", () => {
    render(
      <SettingRow title="Format on save" description="Tidy each file when it is saved.">
        <Switch label="Format on save" />
      </SettingRow>,
    );
    const row = screen.getByRole("group", { name: "Format on save" });
    expect(row).toHaveAccessibleDescription("Tidy each file when it is saved.");
    expect(within(row).getByRole("switch", { name: "Format on save" })).toBeInTheDocument();
    expect(row).toHaveTextContent("Weftly default");
  });

  it("names where an override comes from and offers a reset only then", async () => {
    const onReset = vi.fn();
    const { rerender } = render(<SettingRow title="Tab size" source="defaults" onReset={onReset} />);
    expect(screen.queryByRole("button", { name: /Reset to default/ })).not.toBeInTheDocument();

    rerender(<SettingRow title="Tab size" source="project" onReset={onReset} />);
    expect(screen.getByRole("group", { name: "Tab size" })).toHaveTextContent("This project");
    await userEvent.click(screen.getByRole("button", { name: "Reset to default: Tab size" }));
    expect(onReset).toHaveBeenCalledOnce();

    rerender(<SettingRow title="Tab size" source="local" onReset={onReset} />);
    expect(screen.getByRole("group", { name: "Tab size" })).toHaveTextContent("Just me here");
  });

  it("shows no reset without a handler, and shows a note", () => {
    render(<SettingRow title="Model" source="project" note="2 projects change this" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText("2 projects change this")).toBeInTheDocument();
  });

  it("can put what it does in a tooltip on its title, still read as its description", async () => {
    render(
      <SettingRow title="Wrap long lines" tip="Break lines at the edge." source={null}>
        <Switch label="Wrap long lines" />
      </SettingRow>,
    );
    const row = screen.getByRole("group", { name: "Wrap long lines" });
    expect(row).toHaveAccessibleDescription("Break lines at the edge.");
    expect(row.querySelector("small")).toBeNull();
    await userEvent.hover(within(row).getByText("Wrap long lines"));
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Break lines at the edge.");
  });

  it("leaves the source tag out for a setting with one level", () => {
    const { container } = render(<SettingRow title="Update source" source={null} />);
    expect(container.querySelector(".w-setsrc")).toBeNull();
    expect(screen.queryByRole("button", { name: /Reset/ })).not.toBeInTheDocument();
  });
});

describe("ScopeSwitch", () => {
  it("asks the question and says which file the choice saves to", async () => {
    render(<ScopeSwitch change="Tab size, 2 to 4" />);
    const group = screen.getByRole("group", { name: "For everyone on this project, or just you?" });
    expect(group).toHaveTextContent("Tab size, 2 to 4");
    expect(screen.getByRole("radio", { name: /Everyone on this project/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(group).toHaveTextContent("Saves to .weftly/settings.json");
    await userEvent.click(screen.getByRole("radio", { name: /Just me/ }));
    expect(group).toHaveTextContent("Saves to .weftly/settings.local.json");
  });

  it("saves the chosen scope with the button or Enter, and cancels with Escape", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ScopeSwitch onConfirm={onConfirm} onCancel={onCancel} />);
    const everyone = screen.getByRole("radio", { name: /Everyone/ });
    everyone.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("radio", { name: /Just me/ })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onConfirm).toHaveBeenLastCalledWith("local");
    await userEvent.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onConfirm).toHaveBeenLastCalledWith("local");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it("can be controlled, and has a compact form", async () => {
    function Controlled() {
      const [scope, setScope] = useState<"project" | "local">("local");
      return (
        <>
          <ScopeSwitch variant="compact" value={scope} onValueChange={setScope} />
          <output>{scope}</output>
        </>
      );
    }
    render(<Controlled />);
    expect(screen.getByRole("tab", { name: "Just me" })).toHaveAttribute("aria-selected", "true");
    await userEvent.click(screen.getByRole("tab", { name: "Everyone" }));
    expect(screen.getByRole("status")).toHaveTextContent("project");
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });
});

describe("SettingsPage", () => {
  function Page({ onQuery }: { onQuery?: (q: string) => void }) {
    const [tab, setTab] = useState<SettingSource>("project");
    const sections: SettingsPageSection[] = [
      {
        title: "Editor",
        rows: [
          {
            id: "editor.tabSize",
            title: "Tab size",
            description: "Spaces per indent.",
            keywords: ["indent"],
            source: tab,
            onReset: () => setTab("defaults"),
            control: <span>2</span>,
          },
          { id: "editor.formatOnSave", title: "Format on save", control: <Switch label="Format on save" /> },
        ],
      },
      {
        title: "Files",
        rows: [
          { id: "files.icons", title: "File icons", description: "Colour or plain.", control: <span /> },
        ],
      },
    ];
    return <SettingsPage title="Settings" sections={sections} onQueryChange={onQuery} />;
  }

  it("groups rows under headings", () => {
    render(<Page />);
    expect(screen.getByRole("heading", { level: 2, name: "Settings" })).toBeInTheDocument();
    const editor = screen.getByRole("region", { name: "Editor" });
    expect(
      within(editor)
        .getAllByRole("group")
        .map((g) => g.getAttribute("id")),
    ).toEqual(["editor.tabSize", "editor.formatOnSave"]);
    expect(screen.getByRole("status")).toHaveTextContent("3 settings");
  });

  it("filters by title, description, keyword and heading as you type", async () => {
    const onQuery = vi.fn();
    render(<Page onQuery={onQuery} />);
    const search = screen.getByRole("searchbox", { name: "Search settings" });
    await userEvent.type(search, "indent");
    expect(onQuery).toHaveBeenLastCalledWith("indent");
    expect(screen.getAllByRole("group").map((g) => g.id)).toEqual(["editor.tabSize"]);
    expect(screen.queryByRole("region", { name: "Files" })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("1 setting matches");

    await userEvent.clear(search);
    await userEvent.type(search, "files colour");
    expect(screen.getAllByRole("group").map((g) => g.id)).toEqual(["files.icons"]);

    await userEvent.clear(search);
    await userEvent.type(search, "this project");
    expect(screen.getAllByRole("group").map((g) => g.id)).toEqual(["editor.tabSize"]);
  });

  it("says when nothing matches, and clears with a button or Escape", async () => {
    render(<Page />);
    const search = screen.getByRole("searchbox", { name: "Search settings" });
    await userEvent.type(search, "zebra");
    expect(screen.getByText("No settings match")).toBeInTheDocument();
    expect(screen.getByText("Nothing matches “zebra”. Try another word.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show all settings" }));
    expect(search).toHaveValue("");
    expect(screen.getAllByRole("group")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();

    await userEvent.type(search, "tab");
    await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(search).toHaveValue("");
    expect(search).toHaveFocus();

    await userEvent.type(search, "tab{Escape}");
    expect(search).toHaveValue("");
  });

  it("resets an overridden row from the page", async () => {
    render(<Page />);
    const row = screen.getByRole("group", { name: "Tab size" });
    expect(row).toHaveTextContent("This project");
    await userEvent.click(within(row).getByRole("button", { name: "Reset to default: Tab size" }));
    expect(row).toHaveTextContent("Weftly default");
    expect(within(row).queryByRole("button")).not.toBeInTheDocument();
  });

  it("can be controlled from outside", async () => {
    function Controlled() {
      const [q, setQ] = useState("format");
      return (
        <SettingsPage
          sections={[
            {
              title: "Editor",
              rows: [
                { id: "a", title: "Format on save", control: null },
                { id: "b", title: "Tab size", control: null },
              ],
            },
          ]}
          query={q}
          onQueryChange={setQ}
        />
      );
    }
    render(<Controlled />);
    expect(screen.getAllByRole("group").map((g) => g.id)).toEqual(["a"]);
    await userEvent.clear(screen.getByRole("searchbox"));
    expect(screen.getAllByRole("group")).toHaveLength(2);
  });
});

describe("SettingsPage without its own search", () => {
  it("has no field, shows no count until there is a query, then filters", () => {
    const sections = [
      {
        title: "Files",
        rows: [{ id: "icons", title: "File icons", description: "Colour or plain.", control: null }],
      },
      {
        title: "Updates",
        rows: [{ id: "src", title: "Update source", description: "The GitHub repo.", control: null }],
      },
    ];
    const { rerender } = render(<SettingsPage sections={sections} search={false} query="" />);
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    rerender(<SettingsPage sections={sections} search={false} query="github" />);
    expect(screen.getByRole("status")).toHaveTextContent("1 setting matches");
    expect(screen.queryByText("File icons")).not.toBeInTheDocument();
  });
});

describe("SettingRow source label", () => {
  it("names a default that comes from somewhere other than Weftly", () => {
    render(<SettingRow title="Name" source="defaults" sourceLabel="From the repo" />);
    expect(screen.getByText("From the repo")).toBeInTheDocument();
    expect(screen.queryByText("Weftly default")).not.toBeInTheDocument();
  });
});
