import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { FontPicker, fontStack, nearestWeight, SYSTEM_FONTS } from "./FontPicker";

const PROJECT = [
  { family: "Inter", weights: [400, 500, 600, 700] },
  { family: "Fraunces", weights: [300, 900], fallback: "serif" },
];
const options = () => screen.getAllByRole("option").map((o) => o.textContent);
const search = () => screen.getByRole("combobox", { name: "Find a font" });

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

describe("FontPicker", () => {
  it("lists project fonts first, then system ones, each drawn in itself", () => {
    render(<FontPicker projectFonts={PROJECT} />);
    expect(options().slice(0, 3)).toEqual(["Inter", "Fraunces", "System UI"]);
    expect(
      within(screen.getByRole("group", { name: "In this project" })).getAllByRole("option"),
    ).toHaveLength(2);
    expect(screen.getByRole("option", { name: "Fraunces" }).style.getPropertyValue("--w-fp-font")).toBe(
      '"Fraunces", serif',
    );
    expect(screen.getByRole("option", { name: "Inter" })).toHaveAttribute("aria-selected", "true");
  });

  it("searches, and says when nothing matches", async () => {
    render(<FontPicker projectFonts={PROJECT} />);
    await userEvent.type(search(), "ge");
    expect(options()).toEqual(["Georgia"]);
    expect(screen.queryByRole("group", { name: "In this project" })).toBeNull();
    await userEvent.clear(search());
    await userEvent.type(search(), "zzz");
    expect(screen.getByText("No font matches “zzz”")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(search()).toHaveValue("");
  });

  it("moves through the list with the arrow keys and picks with Enter", async () => {
    const onValueChange = vi.fn();
    render(<FontPicker projectFonts={PROJECT} onValueChange={onValueChange} />);
    search().focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(search()).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { name: "System UI" }).id,
    );
    await userEvent.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}");
    expect(search()).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { name: "Courier New" }).id,
    );
    await userEvent.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("Courier New");
    await userEvent.keyboard("{Control>}{Home}{/Control}{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("Inter");
  });

  it("shows only the family's weights, and moves the weight to the nearest one it has", async () => {
    const onWeightChange = vi.fn();
    render(<FontPicker projectFonts={PROJECT} defaultWeight={600} onWeightChange={onWeightChange} />);
    const weights = () => screen.getAllByRole("radio").map((r) => r.textContent);
    expect(weights()).toEqual(["400Regular", "500Medium", "600Semibold", "700Bold"]);
    expect(screen.getByRole("radio", { name: "600 Semibold" })).toHaveAttribute("aria-checked", "true");
    await press(screen.getByRole("option", { name: "Fraunces" }));
    expect(weights()).toEqual(["300Light", "900Black"]);
    expect(onWeightChange).toHaveBeenLastCalledWith(900);
    expect(screen.getByRole("radio", { name: "900 Black" })).toHaveAttribute("aria-checked", "true");
  });

  it("moves between weights with the arrow keys", async () => {
    const onWeightChange = vi.fn();
    render(<FontPicker projectFonts={PROJECT} onWeightChange={onWeightChange} />);
    screen.getByRole("radio", { name: "400 Regular" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(onWeightChange).toHaveBeenLastCalledWith(500);
    expect(screen.getByRole("radio", { name: "500 Medium" })).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(onWeightChange).toHaveBeenLastCalledWith(700);
  });

  it("follows a controlled family and weight", async () => {
    function Controlled() {
      const [family, setFamily] = useState("Georgia");
      const [weight, setWeight] = useState(700);
      return (
        <>
          <FontPicker value={family} onValueChange={setFamily} weight={weight} onWeightChange={setWeight} />
          <output>
            {family} {weight}
          </output>
        </>
      );
    }
    render(<Controlled />);
    expect(screen.getByRole("option", { name: "Georgia" })).toHaveAttribute("aria-selected", "true");
    await press(screen.getByRole("option", { name: "System UI" }));
    await press(screen.getByRole("radio", { name: "100 Thin" }));
    expect(screen.getByRole("status")).toHaveTextContent("System UI 100");
  });
});

describe("font helpers", () => {
  it("finds the nearest weight, ties going heavier", () => {
    expect(nearestWeight(600, [400, 700])).toBe(700);
    expect(nearestWeight(550, [500, 600])).toBe(600);
    expect(nearestWeight(200, [300, 900])).toBe(300);
    expect(nearestWeight(400, [])).toBe(400);
  });

  it("writes a font stack", () => {
    expect(fontStack({ family: "Inter" })).toBe('"Inter", sans-serif');
    expect(fontStack(SYSTEM_FONTS[0] as (typeof SYSTEM_FONTS)[number])).toBe("system-ui");
  });
});
