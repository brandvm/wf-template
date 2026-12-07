import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { AttributesEditor, checkAttribute, type Attribute } from "./AttributesEditor";
import { BindableField, type BindSource } from "./Binding";
import { VariableField } from "./VariableField";
import { VariablesPanel } from "./VariablesPanel";
import { checkVariableName, cssName, resolveValue, variableOps, type Collection } from "./variableOps";

const COLLECTION: Collection = {
  id: "theme",
  name: "Theme",
  modes: ["Light", "Dark"],
  variables: [
    { id: "a", name: "brand/blue", type: "color", values: { Light: "#007AFF", Dark: "#5AA9FF" }, usage: 12 },
    { id: "b", name: "brand/ink", type: "color", values: { Light: "#0B0B0C" } },
    {
      id: "c",
      name: "text/primary",
      type: "color",
      values: { Light: "#111111", Dark: "#F4F4F5" },
      aliases: { Light: "brand/ink" },
    },
    { id: "d", name: "space/md", type: "size", values: { Light: "16px" }, usage: 3 },
  ],
};

describe("variableOps", () => {
  it("follows aliases, falls back to the base mode, and survives loops", () => {
    const [, ink, primary] = COLLECTION.variables;
    if (!ink || !primary) throw new Error("The test collection is missing variables");
    expect(resolveValue(COLLECTION, primary, "Light")).toBe("#0B0B0C");
    expect(resolveValue(COLLECTION, ink, "Dark")).toBe("#0B0B0C");
    const looped = variableOps.setAlias(COLLECTION, "b", "Light", "text/primary");
    expect(looped).toBe(COLLECTION);
  });

  it("detaching an alias keeps the value it showed", () => {
    const next = variableOps.setAlias(COLLECTION, "c", "Light", null);
    const primary = next.variables.find((v) => v.id === "c");
    expect(primary?.values.Light).toBe("#0B0B0C");
    expect(primary?.aliases?.Light).toBeUndefined();
  });

  it("checks names as custom properties and makes free names", () => {
    expect(cssName("brand/Blue")).toBe("--brand-blue");
    expect(checkVariableName(COLLECTION, "brand blue")).toMatch(/letters/);
    expect(checkVariableName(COLLECTION, "brand/blue")).toBe("--brand-blue already exists");
    const made = variableOps.create(variableOps.create(COLLECTION, "size", "space"), "size", "space");
    expect(made.variables.slice(-2).map((v) => v.name)).toEqual(["space/size", "space/size-2"]);
  });

  it("reorders only within a group", () => {
    expect(variableOps.nudge(COLLECTION, "b", -1).variables.map((v) => v.id)).toEqual(["b", "a", "c", "d"]);
    expect(variableOps.nudge(COLLECTION, "c", -1)).toBe(COLLECTION);
  });
});

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

function Managed() {
  const [c, setC] = useState(COLLECTION);
  return <VariablesPanel collections={[c]} onChange={setC} />;
}

describe("VariablesPanel", () => {
  it("shows one column per mode, grouped, with aliases bound", () => {
    render(<Managed />);
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "",
      "Name",
      "Light",
      "Dark",
      "Used",
    ]);
    expect(
      screen.getByRole("button", { name: /text\/primary in Light: bound to brand\/ink/ }),
    ).toBeInTheDocument();
  });

  it("asks for a type first, then names the new variable", async () => {
    render(<Managed />);
    await userEvent.click(screen.getByRole("button", { name: "New variable" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Size" }));
    const field = screen.getByRole("textbox", { name: "Rename size" });
    await userEvent.clear(field);
    await userEvent.type(field, "space/lg{Enter}");
    expect(screen.getByTitle(/--space-lg/)).toBeInTheDocument();
  });

  it("opens the type menu with a real press, focuses its first type, and picking one closes it", async () => {
    render(<Managed />);
    await press(screen.getByRole("button", { name: "New variable" }));
    const menu = screen.getByRole("menu", { name: "Variable type" });
    expect(screen.getByRole("menuitem", { name: "Colour" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Size" })).toHaveFocus();
    await press(screen.getByRole("menuitem", { name: "Number" }));
    expect(menu).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Rename number" })).toHaveFocus();
  });

  it("collapses and opens a group from its row with a real press", async () => {
    render(<Managed />);
    const group = screen.getByRole("button", { name: /brand/, expanded: true });
    expect(screen.getByRole("textbox", { name: "brand/blue in Light" })).toBeInTheDocument();
    await press(group);
    expect(group).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("textbox", { name: "brand/blue in Light" })).not.toBeInTheDocument();
    await press(group);
    expect(screen.getByRole("textbox", { name: "brand/blue in Light" })).toBeInTheDocument();
  });

  it("renames in place: a taken name says why and stays, Escape keeps the old name", async () => {
    render(<Managed />);
    const name = screen.getByTitle(/--brand-blue/);
    await userEvent.dblClick(name);
    const field = screen.getByRole("textbox", { name: "Rename brand/blue" });
    await userEvent.clear(field);
    await userEvent.type(field, "brand/ink{Enter}");
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(field).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.getByTitle(/--brand-blue/)).toBeInTheDocument();
  });

  it("says where variables are used before deleting them", async () => {
    render(<Managed />);
    await userEvent.click(screen.getByRole("checkbox", { name: "Select brand/blue" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Select space/md" }));
    expect(screen.getByRole("status")).toHaveTextContent("2 selected, used in 15 places");
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByRole("dialog", { name: "Delete 2 variables?" })).toHaveTextContent(
      "used in 15 places",
    );
    const confirm = screen.getAllByRole("button", { name: "Delete" }).at(-1);
    if (!confirm) throw new Error("No Delete button in the dialog");
    await userEvent.click(confirm);
    expect(screen.queryByText("blue")).not.toBeInTheDocument();
  });
});

describe("AttributesEditor", () => {
  it("refuses reserved, malformed and repeated names with a reason", () => {
    const list: Attribute[] = [
      { name: "class", value: "x" },
      { name: "9lives", value: "" },
      { name: "data-id", value: "1" },
      { name: "DATA-ID", value: "2" },
      { name: "aria-label", value: "Menu" },
    ];
    expect(checkAttribute(list, 0)).toMatch(/Classes section/);
    expect(checkAttribute(list, 1)).toMatch(/start with a letter/);
    expect(checkAttribute(list, 3)).toMatch(/already set/);
    expect(checkAttribute(list, 4)).toBeNull();
  });

  it("adds rows and gives on/off attributes a switch", async () => {
    function Example() {
      const [attrs, setAttrs] = useState<readonly Attribute[]>([{ name: "hidden", value: true }]);
      return <AttributesEditor attributes={attrs} onChange={setAttrs} />;
    }
    render(<Example />);
    expect(screen.getByRole("switch", { name: "hidden on" })).toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "Add attribute" }));
    await userEvent.type(screen.getByRole("combobox", { name: "Attribute 2 name" }), "data-track");
    await userEvent.type(screen.getByRole("textbox", { name: "data-track value" }), "hero-cta");
    expect(screen.getByRole("textbox", { name: "data-track value" })).toHaveValue("hero-cta");
  });
});

describe("BindableField", () => {
  const SOURCES: BindSource[] = [
    { id: "v1", label: "text/headline", kind: "variable", type: "string", preview: "Preview every save" },
    { id: "c1", label: "post.title", kind: "content", type: "string" },
    { id: "c2", label: "post.views", kind: "content", type: "number" },
  ];
  it("offers only sources of the right type, grouped, and binds", async () => {
    const onBind = vi.fn();
    render(
      <BindableField label="heading" type="string" bound={null} onBind={onBind} sources={SOURCES}>
        <input aria-label="heading" />
      </BindableField>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Bind heading" }));
    expect(screen.getByText("Variables")).toBeInTheDocument();
    expect(screen.queryByRole("menuitemradio", { name: /post\.views/ })).not.toBeInTheDocument();
    await userEvent.setup().pointer([
      { keys: "[MouseLeft>]", target: screen.getByRole("menuitemradio", { name: /post\.title/ }) },
      { keys: "[/MouseLeft]", target: screen.getByRole("menuitemradio", { name: /post\.title/ }) },
    ]);
    expect(onBind).toHaveBeenCalledWith("c1");
  });

  it("shows a colour swatch for colour sources, in the picker and on the bound chip", async () => {
    const COLOURS: BindSource[] = [
      { id: "brand", label: "brand/500", kind: "variable", type: "color", preview: "#007aff" },
      { id: "ink", label: "text/ink", kind: "variable", type: "color", preview: "rgb(20, 20, 20)" },
    ];
    const swatch = (el: Element) => el.querySelector<HTMLElement>(".w-swatch")?.style.background ?? null;
    const { rerender } = render(
      <BindableField label="fill" type="color" bound={null} onBind={() => {}} sources={COLOURS}>
        <input aria-label="fill" />
      </BindableField>,
    );
    const user = userEvent.setup();
    const dot = screen.getByRole("button", { name: "Bind fill" });
    await user.pointer([
      { keys: "[MouseLeft>]", target: dot },
      { keys: "[/MouseLeft]", target: dot },
    ]);
    expect(swatch(screen.getByRole("menuitemradio", { name: /brand\/500/ }))).toBe("rgb(0, 122, 255)");
    expect(swatch(screen.getByRole("menuitemradio", { name: /text\/ink/ }))).toBe("rgb(20, 20, 20)");
    rerender(
      <BindableField label="fill" type="color" bound="brand" onBind={() => {}} sources={COLOURS}>
        <input aria-label="fill" />
      </BindableField>,
    );
    const chip = screen.getByRole("button", { name: /fill: bound to brand\/500/ });
    expect(swatch(chip)).toBe("rgb(0, 122, 255)");
  });

  it("keeps the kind's icon for sources that aren't colours", () => {
    render(
      <BindableField label="heading" type="string" bound="v1" onBind={() => {}} sources={SOURCES}>
        <input aria-label="heading" />
      </BindableField>,
    );
    const chip = screen.getByRole("button", { name: /heading: bound to text\/headline/ });
    expect(chip.querySelector(".w-swatch")).toBeNull();
  });
});

describe("VariableField editors", () => {
  it("opens the value editor for a long value and applies it", async () => {
    const onValueChange = vi.fn();
    render(
      <VariableField
        label="Padding top"
        type="size"
        value="96px"
        onValueChange={onValueChange}
        bound={null}
        variables={[{ name: "space/md", type: "size", value: "16px" }]}
      />,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Edit Padding top in a bigger field" }));
    expect(screen.getByRole("dialog", { name: "Edit Padding top" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(onValueChange).toHaveBeenCalledWith("96px");
    expect(screen.queryByRole("dialog", { name: "Edit Padding top" })).not.toBeInTheDocument();
  });

  it("opens the colour picker from the swatch, with Option+Return from the field too", async () => {
    render(
      <VariableField
        label="Fill"
        type="color"
        value="#007AFF"
        bound={null}
        variables={[]}
        onValueChange={() => {}}
      />,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("textbox", { name: "Fill" }));
    await user.keyboard("{Alt>}{Enter}{/Alt}");
    expect(screen.getByRole("dialog", { name: "Colour for Fill" })).toBeInTheDocument();
  });
});
