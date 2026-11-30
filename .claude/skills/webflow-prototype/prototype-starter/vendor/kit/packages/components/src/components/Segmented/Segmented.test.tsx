import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Segmented } from "./Segmented";

const MODES = [
  { value: "preview", label: "Preview" },
  { value: "webflow", label: "Webflow" },
  { value: "figma", label: "Figma" },
] as const;

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

describe("Segmented", () => {
  it("selects the first option by default and is one Tab stop", () => {
    render(<Segmented label="Mode" options={MODES} />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs.map((t) => t.tabIndex)).toEqual([0, -1, -1]);
  });

  it("selects on click", async () => {
    const onValueChange = vi.fn();
    render(<Segmented label="Mode" options={MODES} onValueChange={onValueChange} />);
    await press(screen.getByRole("tab", { name: "Figma" }));
    expect(screen.getByRole("tab", { name: "Figma" })).toHaveAttribute("aria-selected", "true");
    expect(onValueChange).toHaveBeenCalledWith("figma");
  });

  it("moves with the arrow keys, wraps, and follows focus", async () => {
    render(<Segmented label="Mode" options={MODES} />);
    screen.getByRole("tab", { name: "Preview" }).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Figma" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Figma" })).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "Preview" })).toHaveAttribute("aria-selected", "true");
  });

  it("in active mode shows only the selected label; the others are named and show their shortcut on focus", async () => {
    const options = [
      { value: "site", label: "Site", icon: "monitor" as const, keys: ["alt", "1"] },
      { value: "webflow", label: "Webflow", icon: "globe" as const, keys: ["alt", "3"] },
    ];
    render(<Segmented label="Lens" options={options} value="site" widths="active" />);
    expect(screen.getByRole("tablist")).toHaveClass("active-label");
    expect(screen.getByRole("tab", { name: "Site" })).not.toHaveAttribute("aria-label");
    const webflow = screen.getByRole("tab", { name: "Webflow" });
    expect(webflow).toHaveAttribute("aria-label", "Webflow");
    act(() => webflow.focus());
    const tip = screen.getByRole("tooltip");
    expect(tip).toHaveTextContent("Webflow");
    expect(tip.querySelector(".w-shortcut")).toHaveAttribute("aria-label", "Option 3");
  });

  it("names icon-only options", () => {
    render(
      <Segmented
        label="Mode"
        variant="icons"
        options={[
          { value: "preview", icon: "monitor", title: "Preview" },
          { value: "figma", icon: "frame", title: "Figma" },
        ]}
      />,
    );
    expect(screen.getByRole("tab", { name: "Figma" })).toBeInTheDocument();
  });

  it("names icon-only options in a tooltip, on hover after a rest and at once on keyboard focus", async () => {
    render(
      <Segmented
        label="Show"
        variant="icons"
        defaultValue="site"
        options={[
          { value: "site", icon: "monitor", title: "Site" },
          { value: "webflow", icon: "globe", title: "Webflow" },
        ]}
      />,
    );
    const webflow = screen.getByRole("tab", { name: "Webflow" });
    expect(webflow).not.toHaveAttribute("title");
    await userEvent.hover(webflow);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Webflow");
    await userEvent.unhover(webflow);
    expect(screen.queryByRole("tooltip")).toBeNull();
    await userEvent.tab();
    expect(screen.getByRole("tooltip")).toHaveTextContent("Site");
    await userEvent.click(screen.getByRole("tab", { name: "Site" }));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("wraps as a radiogroup for picking a value, with a prefix and its own look per option", async () => {
    const onValueChange = vi.fn();
    render(
      <Segmented
        wrap
        semantics="radio"
        label="Weight"
        value="700"
        onValueChange={onValueChange}
        options={[
          { value: "400", prefix: "400", label: "Regular", style: { fontWeight: 400 } },
          { value: "700", prefix: "700", label: "Bold", style: { fontWeight: 700 } },
        ]}
      />,
    );
    const group = screen.getByRole("radiogroup", { name: "Weight" });
    expect(group).toHaveClass("w-seg", "wrap");
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    const bold = screen.getByRole("radio", { name: "700 Bold" });
    expect(bold).toBeChecked();
    expect(bold).toHaveStyle({ fontWeight: "700" });
    await press(screen.getByRole("radio", { name: "400 Regular" }));
    expect(onValueChange).toHaveBeenCalledWith("400");
  });

  it("keeps a Tab stop on the first option when the value is none of them", () => {
    render(<Segmented wrap semantics="radio" label="Preset" value="Other" options={MODES} />);
    expect(screen.getAllByRole("radio").map((r) => r.tabIndex)).toEqual([0, -1, -1]);
    expect(screen.getAllByRole("radio").every((r) => r.getAttribute("aria-checked") === "false")).toBe(true);
  });

  it("draws a colour swatch before an option's label when given one", () => {
    render(
      <Segmented
        label="First colour"
        semantics="radio"
        options={[
          { value: "brand", label: "brand", swatch: "#007aff" },
          { value: "plain", label: "plain" },
        ]}
      />,
    );
    const brand = screen.getByRole("radio", { name: "brand" });
    expect(brand.querySelector<HTMLElement>(".w-swatch")?.style.background).toBe("rgb(0, 122, 255)");
    const plain = screen.getByRole("radio", { name: "plain" });
    expect(plain.querySelector(".w-swatch")).toBeNull();
  });

  it("goes to the last option with End and wraps forward to the first", async () => {
    render(<Segmented label="Mode" options={MODES} />);
    screen.getByRole("tab", { name: "Preview" }).focus();
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Figma" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Preview" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Preview" })).toHaveFocus();
  });

  it("skips disabled options with the arrow keys and can't choose them", async () => {
    const onValueChange = vi.fn();
    const options = [MODES[0], { ...MODES[1], disabled: true }, MODES[2]];
    render(<Segmented label="Mode" options={options} onValueChange={onValueChange} />);
    const webflow = screen.getByRole("tab", { name: "Webflow" });
    expect(webflow).toBeDisabled();
    await press(webflow);
    screen.getByRole("tab", { name: "Preview" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Figma" })).toHaveFocus();
    expect(onValueChange.mock.calls).toEqual([["figma"]]);
  });

  it("from no selection, the left arrow goes to the last option", async () => {
    render(<Segmented semantics="radio" label="Preset" defaultValue="Other" options={MODES} />);
    screen.getByRole("radio", { name: "Preview" }).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("radio", { name: "Figma" })).toBeChecked();
  });

  it("keeps the parent's value when controlled", async () => {
    const onValueChange = vi.fn();
    render(<Segmented label="Mode" options={MODES} value="preview" onValueChange={onValueChange} />);
    await press(screen.getByRole("tab", { name: "Figma" }));
    expect(onValueChange).toHaveBeenCalledWith("figma");
    expect(screen.getByRole("tab", { name: "Preview" })).toHaveAttribute("aria-selected", "true");
  });
});
