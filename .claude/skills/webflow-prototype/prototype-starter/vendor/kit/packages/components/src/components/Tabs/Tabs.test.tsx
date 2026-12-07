import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Tabs } from "./Tabs";

const PANELS = ["Pages", "Layers", "Classes", "Code"] as const;

describe("Tabs", () => {
  it("shows the given tab as selected", () => {
    render(<Tabs label="Panel" tabs={PANELS} defaultValue="Layers" />);
    expect(screen.getByRole("tab", { name: "Layers" })).toHaveAttribute("aria-selected", "true");
  });

  it("selects on click and with the arrow keys", async () => {
    const onValueChange = vi.fn();
    render(<Tabs label="Panel" tabs={PANELS} onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole("tab", { name: "Classes" }));
    await userEvent.keyboard("{ArrowRight}{End}{ArrowRight}");
    expect(onValueChange.mock.calls.map(([v]) => v)).toEqual(["Classes", "Code", "Code", "Pages"]);
    expect(screen.getByRole("tab", { name: "Pages" })).toHaveFocus();
  });

  it("is one Tab stop, on the selected tab", async () => {
    render(<Tabs label="Panel" tabs={PANELS} defaultValue="Classes" />);
    expect(screen.getAllByRole("tab").map((t) => t.tabIndex)).toEqual([-1, -1, 0, -1]);
    await userEvent.tab();
    expect(screen.getByRole("tab", { name: "Classes" })).toHaveFocus();
  });

  it("goes to the first and last tab with Home and End, and the arrows wrap", async () => {
    render(<Tabs label="Panel" tabs={PANELS} />);
    screen.getByRole("tab", { name: "Pages" }).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Code" })).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "Pages" })).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Code" })).toHaveAttribute("aria-selected", "true");
  });

  it("skips disabled tabs with the arrow keys", async () => {
    render(<Tabs label="Panel" tabs={PANELS} disabled={["Layers"]} />);
    expect(screen.getByRole("tab", { name: "Layers" })).toBeDisabled();
    screen.getByRole("tab", { name: "Pages" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Classes" })).toHaveFocus();
    expect(screen.getByRole("tab", { name: "Classes" })).toHaveAttribute("aria-selected", "true");
  });

  it("with manual activation, the arrows move focus and Enter or Space selects", async () => {
    const onValueChange = vi.fn();
    render(<Tabs label="Panel" tabs={PANELS} activation="manual" onValueChange={onValueChange} />);
    screen.getByRole("tab", { name: "Pages" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Layers" })).toHaveFocus();
    expect(screen.getByRole("tab", { name: "Pages" })).toHaveAttribute("aria-selected", "true");
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("tab", { name: "Layers" })).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowRight} ");
    expect(onValueChange.mock.calls.map(([v]) => v)).toEqual(["Layers", "Classes"]);
  });

  it("keeps the parent's tab when controlled", async () => {
    const onValueChange = vi.fn();
    render(<Tabs label="Panel" tabs={PANELS} value="Pages" onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole("tab", { name: "Code" }));
    expect(onValueChange).toHaveBeenCalledWith("Code");
    expect(screen.getByRole("tab", { name: "Pages" })).toHaveAttribute("aria-selected", "true");
  });
});
