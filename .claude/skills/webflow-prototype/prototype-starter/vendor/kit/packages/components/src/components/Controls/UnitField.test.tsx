import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { UnitField } from "./UnitField";
import { convertUnit, formatUnitValue, parseUnitValue, pxPer, switchUnit } from "./units";

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

describe("parseUnitValue", () => {
  it("reads numbers with units, signs, decimals and spaces", () => {
    expect(parseUnitValue("2rem")).toEqual({ value: 2, unit: "rem" });
    expect(parseUnitValue(" -1.5 EM ")).toEqual({ value: -1.5, unit: "em" });
    expect(parseUnitValue(".5vw")).toEqual({ value: 0.5, unit: "vw" });
    expect(parseUnitValue("50%")).toEqual({ value: 50, unit: "%" });
    expect(parseUnitValue("+3px")).toEqual({ value: 3, unit: "px" });
  });

  it("gives a bare number the fallback unit, and reads auto", () => {
    expect(parseUnitValue("12")).toEqual({ value: 12, unit: "px" });
    expect(parseUnitValue("12", undefined, "rem")).toEqual({ value: 12, unit: "rem" });
    expect(parseUnitValue("AUTO")).toEqual({ value: null, unit: "auto" });
  });

  it("refuses units that aren't offered, and text that isn't a length", () => {
    expect(parseUnitValue("auto", ["px"])).toBeNull();
    expect(parseUnitValue("2pt")).toBeNull();
    expect(parseUnitValue("2rem", ["px", "%"])).toBeNull();
    for (const bad of ["", "px", "1.2.3px", "two", "1 2px", "2auto"]) expect(parseUnitValue(bad)).toBeNull();
  });

  it("writes values back", () => {
    expect(formatUnitValue({ value: 1.23456, unit: "rem" })).toBe("1.235rem");
    expect(formatUnitValue({ value: -0, unit: "px" })).toBe("0px");
    expect(formatUnitValue({ value: null, unit: "auto" })).toBe("auto");
  });
});

describe("convertUnit", () => {
  it("converts px, rem and em with the root size", () => {
    expect(convertUnit(32, "px", "rem")).toBe(2);
    expect(convertUnit(1.5, "rem", "px")).toBe(24);
    expect(convertUnit(20, "px", "rem", { rootSize: 10 })).toBe(2);
    expect(convertUnit(2, "em", "px", { emSize: 20 })).toBe(40);
    expect(convertUnit(2, "em", "rem", { rootSize: 16 })).toBe(2);
    expect(convertUnit(12, "pt", "px")).toBe(16);
  });

  it("needs a context for %, vw and vh", () => {
    expect(convertUnit(50, "%", "px")).toBeNull();
    expect(convertUnit(50, "%", "px", { percentOf: 400 })).toBe(200);
    expect(convertUnit(144, "px", "vw", { viewportWidth: 1440 })).toBe(10);
    expect(convertUnit(10, "vh", "rem", { viewportHeight: 800 })).toBe(5);
    expect(convertUnit(10, "vmin", "px", { viewportWidth: 1000, viewportHeight: 500 })).toBe(50);
    expect(convertUnit(1, "vw", "px")).toBeNull();
    expect(convertUnit(1, "px", "lightyears")).toBeNull();
    expect(convertUnit(7, "vw", "vw")).toBe(7);
  });

  it("knows px per unit", () => {
    expect(pxPer("rem", { rootSize: 18 })).toBe(18);
    expect(pxPer("%", { percentOf: 0 })).toBe(0);
    expect(convertUnit(5, "px", "%", { percentOf: 0 })).toBeNull();
  });
});

describe("switchUnit", () => {
  it("converts where it can and keeps the number where it can't", () => {
    expect(switchUnit({ value: 24, unit: "px" }, "rem")).toEqual({ value: 1.5, unit: "rem" });
    expect(switchUnit({ value: 24, unit: "px" }, "%")).toEqual({ value: 24, unit: "%" });
  });

  it("drops the number for auto and comes back from the remembered value", () => {
    expect(switchUnit({ value: 24, unit: "px" }, "auto")).toEqual({ value: null, unit: "auto" });
    expect(switchUnit({ value: null, unit: "auto" }, "rem", {}, { value: 32, unit: "px" })).toEqual({
      value: 2,
      unit: "rem",
    });
    expect(switchUnit({ value: null, unit: "auto" }, "px")).toEqual({ value: 0, unit: "px" });
  });
});

describe("UnitField", () => {
  it("steps with the arrow keys in the unit's own step, ten times with Shift", async () => {
    const onValueChange = vi.fn();
    render(<UnitField label="Width" defaultValue="1rem" onValueChange={onValueChange} />);
    const field = screen.getByRole("spinbutton", { name: "Width" });
    field.focus();
    await userEvent.keyboard("{ArrowUp}");
    expect(onValueChange).toHaveBeenLastCalledWith("1.1rem");
    await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
    expect(onValueChange).toHaveBeenLastCalledWith("0.1rem");
    expect(field).toHaveAttribute("aria-valuetext", "0.1 rem");
  });

  it("reads typed units and auto, and puts back text that isn't a length", async () => {
    const onValueChange = vi.fn();
    render(<UnitField label="Width" defaultValue="10px" onValueChange={onValueChange} />);
    const field = screen.getByRole("spinbutton", { name: "Width" });
    await userEvent.clear(field);
    await userEvent.type(field, "2rem{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("2rem");
    expect(screen.getByRole("button", { name: "Width unit: rem" })).toBeInTheDocument();
    await userEvent.clear(field);
    await userEvent.type(field, "3{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("3rem");
    await userEvent.clear(field);
    await userEvent.type(field, "wide{Enter}");
    expect(field).toHaveValue("3");
    await userEvent.clear(field);
    await userEvent.type(field, "auto{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("auto");
    expect(field).toHaveAttribute("readonly");
    expect(field).toHaveValue("Auto");
  });

  it("converts when the unit is switched from the menu, and comes back from auto", async () => {
    const onValueChange = vi.fn();
    render(<UnitField label="Gap" defaultValue="24px" onValueChange={onValueChange} />);
    await press(screen.getByRole("button", { name: "Gap unit: px" }));
    await press(screen.getByRole("menuitemradio", { name: "rem" }));
    expect(onValueChange).toHaveBeenLastCalledWith("1.5rem");
    // No context: % keeps the number.
    await press(screen.getByRole("button", { name: "Gap unit: rem" }));
    await press(screen.getByRole("menuitemradio", { name: "%" }));
    expect(onValueChange).toHaveBeenLastCalledWith("1.5%");
    await press(screen.getByRole("button", { name: "Gap unit: %" }));
    await press(screen.getByRole("menuitemradio", { name: "Auto" }));
    expect(onValueChange).toHaveBeenLastCalledWith("auto");
    // Arrow keys do nothing while it is auto.
    screen.getByRole("spinbutton", { name: "Gap" }).focus();
    await userEvent.keyboard("{ArrowUp}");
    expect(onValueChange).toHaveBeenLastCalledWith("auto");
    await press(screen.getByRole("button", { name: "Gap unit: Auto" }));
    await press(screen.getByRole("menuitemradio", { name: "px" }));
    expect(onValueChange).toHaveBeenLastCalledWith("1.5px");
  });

  it("uses the context for vw, the root size for rem, and opens the menu from the keyboard", async () => {
    const onValueChange = vi.fn();
    render(
      <UnitField
        label="Size"
        defaultValue="144px"
        rootSize={18}
        context={{ viewportWidth: 1440 }}
        onValueChange={onValueChange}
      />,
    );
    const unit = screen.getByRole("button", { name: "Size unit: px" });
    unit.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menu", { name: "Size unit" })).toBeInTheDocument();
    await press(screen.getByRole("menuitemradio", { name: "vw" }));
    expect(onValueChange).toHaveBeenLastCalledWith("10vw");
    await press(screen.getByRole("button", { name: "Size unit: vw" }));
    await press(screen.getByRole("menuitemradio", { name: "rem" }));
    expect(onValueChange).toHaveBeenLastCalledWith("8rem");
  });

  it("offers only the units it is given, keeps to its limits and scrubs from the prefix", async () => {
    const onValueChange = vi.fn();
    render(
      <UnitField
        label="Opacity"
        prefix="O"
        units={["%"]}
        defaultValue="50%"
        min={0}
        max={100}
        onValueChange={onValueChange}
      />,
    );
    await press(screen.getByRole("button", { name: "Opacity unit: %" }));
    expect(screen.getAllByRole("menuitemradio").map((m) => m.textContent)).toEqual(["%"]);
    await userEvent.keyboard("{Escape}");
    const field = screen.getByRole("spinbutton", { name: "Opacity" });
    await userEvent.clear(field);
    await userEvent.type(field, "150{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("100%");
    const pre = screen.getByText("O");
    fireEvent.pointerDown(pre, { clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(pre, { clientX: -20, pointerId: 1 });
    expect(onValueChange).toHaveBeenLastCalledWith("80%");
  });

  it("follows a controlled value", async () => {
    function Controlled() {
      const [v, setV] = useState("16px");
      return (
        <>
          <UnitField label="Size" value={v} onValueChange={setV} />
          <output>{v}</output>
        </>
      );
    }
    render(<Controlled />);
    screen.getByRole("spinbutton", { name: "Size" }).focus();
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(screen.getByRole("status")).toHaveTextContent("18px");
  });
});
