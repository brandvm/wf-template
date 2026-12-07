import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ColorPicker, ColorPickerField } from "./ColorPicker";

const SWATCHES = [
  {
    label: "Variables",
    colors: [
      { name: "brand/blue", value: "#007AFF" },
      { name: "ink", value: "#111111" },
    ],
  },
  { label: "Recent", colors: [{ value: "#FF0000" }, { value: "rgb(0 255 0)" }] },
];

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

describe("ColorPicker", () => {
  afterEach(() => {
    delete (window as unknown as { EyeDropper?: unknown }).EyeDropper;
  });

  it("moves saturation and brightness with the arrow keys, by 1 and by 10 with Shift", async () => {
    const onValueChange = vi.fn();
    render(<ColorPicker defaultValue="hsl(0 0% 50%)" defaultFormat="hex" onValueChange={onValueChange} />);
    const square = screen.getByRole("slider", { name: "Saturation and brightness" });
    expect(square).toHaveAttribute("aria-valuetext", "Saturation 0%, brightness 50%");
    square.focus();
    await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}{ArrowUp}");
    expect(square).toHaveAttribute("aria-valuetext", "Saturation 10%, brightness 51%");
    expect(onValueChange).toHaveBeenCalledTimes(2);
    expect(onValueChange).toHaveBeenLastCalledWith("#827575");
  });

  it("keeps the hue when the colour goes grey, and moves the hue and alpha sliders", async () => {
    render(<ColorPicker defaultValue="#FF0000" />);
    const hue = screen.getByRole("slider", { name: "Hue" });
    hue.focus();
    await userEvent.keyboard("{Shift>}{ArrowRight}{ArrowRight}{/Shift}");
    expect(hue).toHaveAttribute("aria-valuenow", "20");
    // Drag brightness to zero: the colour is black, but the hue stays where it was.
    screen.getByRole("slider", { name: "Saturation and brightness" }).focus();
    await userEvent.keyboard("{Shift>}" + "{ArrowDown}".repeat(10) + "{/Shift}");
    expect(screen.getByRole("textbox", { name: "Hex" })).toHaveValue("#000000");
    expect(hue).toHaveAttribute("aria-valuenow", "20");
    const alpha = screen.getByRole("slider", { name: "Alpha" });
    alpha.focus();
    await userEvent.keyboard("{Home}");
    expect(alpha).toHaveAttribute("aria-valuetext", "0%");
  });

  it("picks from the square with the pointer", () => {
    const onValueChange = vi.fn();
    render(<ColorPicker defaultValue="#FF0000" onValueChange={onValueChange} />);
    const square = screen.getByRole("slider", { name: "Saturation and brightness" });
    square.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100 }) as DOMRect;
    fireEvent.pointerDown(square, { button: 0, clientX: 200, clientY: 50, pointerId: 1 });
    expect(onValueChange).toHaveBeenLastCalledWith("#800000");
  });

  it("switches formats, writing the value in the format chosen, with a field per channel", async () => {
    const onValueChange = vi.fn();
    render(<ColorPicker defaultValue="#007AFF" onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole("tab", { name: "RGB" }));
    expect(onValueChange).toHaveBeenLastCalledWith("rgb(0 122 255)");
    const red = screen.getByRole("spinbutton", { name: "Red" });
    await userEvent.clear(red);
    await userEvent.type(red, "255{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("rgb(255 122 255)");

    await userEvent.click(screen.getByRole("tab", { name: "HSL" }));
    expect(onValueChange).toHaveBeenLastCalledWith("hsl(300 100% 74%)");
    expect(screen.getByRole("spinbutton", { name: "Lightness" })).toHaveValue("74");

    await userEvent.click(screen.getByRole("tab", { name: "OKLCH" }));
    expect(String(onValueChange.mock.lastCall?.[0])).toMatch(/^oklch\(/);
    expect(screen.getByRole("spinbutton", { name: "Chroma" })).toBeInTheDocument();

    const alpha = screen.getByRole("spinbutton", { name: "Alpha" });
    await userEvent.clear(alpha);
    await userEvent.type(alpha, "50{Enter}");
    expect(String(onValueChange.mock.lastCall?.[0])).toMatch(/ \/ 50%\)$/);
  });

  it("takes a typed hex and puts back one that isn't", async () => {
    const onValueChange = vi.fn();
    render(<ColorPicker defaultValue="#007AFF" onValueChange={onValueChange} />);
    const hex = screen.getByRole("textbox", { name: "Hex" });
    await userEvent.clear(hex);
    await userEvent.type(hex, "f80{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("#FF8800");
    await userEvent.clear(hex);
    await userEvent.type(hex, "nope{Enter}");
    expect(hex).toHaveValue("#FF8800");
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it("follows a controlled value", () => {
    function Controlled() {
      const [c, setC] = useState("#007AFF");
      return (
        <>
          <ColorPicker value={c} onValueChange={setC} />
          <button type="button" onClick={() => setC("rgb(255 0 0)")}>
            Make red
          </button>
          <output>{c}</output>
        </>
      );
    }
    render(<Controlled />);
    fireEvent.click(screen.getByRole("button", { name: "Make red" }));
    expect(screen.getByRole("textbox", { name: "Hex" })).toHaveValue("#FF0000");
    expect(screen.getByRole("slider", { name: "Hue" })).toHaveAttribute("aria-valuenow", "0");
  });

  it("shows variables by name and binds one when it is clicked; other swatches set the colour", async () => {
    const onBindVariable = vi.fn();
    const onValueChange = vi.fn();
    render(
      <ColorPicker
        defaultValue="#000000"
        swatches={SWATCHES}
        bound="ink"
        onBindVariable={onBindVariable}
        onValueChange={onValueChange}
      />,
    );
    expect(screen.getByRole("button", { name: "ink, #111111, bound" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await userEvent.click(screen.getByRole("button", { name: "brand/blue, #007AFF" }));
    expect(onBindVariable).toHaveBeenCalledWith("brand/blue");
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "rgb(0 255 0)" }));
    expect(onValueChange).toHaveBeenLastCalledWith("#00FF00");
  });

  it("checks contrast against the background, in words", () => {
    const { rerender } = render(<ColorPicker value="#FFFFFF" background="#000000" />);
    expect(screen.getByText("AAA")).toBeInTheDocument();
    expect(screen.getByText(/21\.00:1/)).toHaveTextContent("21.00:1 against #000000");
    rerender(<ColorPicker value="#767676" background="#FFFFFF" />);
    expect(screen.getByText("AA")).toBeInTheDocument();
    rerender(<ColorPicker value="#949494" background="#FFFFFF" />);
    expect(screen.getByText("AA large")).toBeInTheDocument();
    expect(screen.getByText("AA for large text only")).toHaveClass("w-cp-sr");
    rerender(<ColorPicker value="#EEEEEE" background="#FFFFFF" />);
    expect(screen.getByText("Fails")).toBeInTheDocument();
  });

  it("saves the colour as a variable under a typed name", async () => {
    const onSaveVariable = vi.fn();
    render(<ColorPicker defaultValue="#007AFF" onSaveVariable={onSaveVariable} />);
    await userEvent.click(screen.getByRole("button", { name: "Save as variable" }));
    const name = screen.getByRole("textbox", { name: "Variable name" });
    expect(name).toHaveFocus();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    await userEvent.type(name, "brand/accent{Enter}");
    expect(onSaveVariable).toHaveBeenCalledWith("brand/accent", "#007AFF");
    expect(screen.getByRole("button", { name: "Save as variable" })).toBeInTheDocument();
  });

  it("offers the eyedropper only where the browser has one", async () => {
    const { unmount } = render(<ColorPicker />);
    expect(screen.queryByRole("button", { name: "Pick a colour from the screen" })).toBeNull();
    unmount();
    (window as unknown as { EyeDropper: unknown }).EyeDropper = class {
      open = () => Promise.resolve({ sRGBHex: "#123456" });
    };
    const onValueChange = vi.fn();
    render(<ColorPicker onValueChange={onValueChange} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Pick a colour from the screen" }));
    });
    expect(onValueChange).toHaveBeenCalledWith("#123456");
  });
});

describe("ColorPicker in Display P3", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("converts to P3 with the matrices, and edits P3 channels", async () => {
    const onValueChange = vi.fn();
    render(<ColorPicker defaultValue="#FF0000" p3Support="supported" onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole("tab", { name: "P3" }));
    expect(onValueChange).toHaveBeenLastCalledWith("color(display-p3 0.9175 0.2003 0.1386)");
    // sRGB red is inside P3, so there is no gamut note.
    expect(screen.queryByText(/Outside sRGB/)).toBeNull();
    const green = screen.getByRole("spinbutton", { name: "P3 green" });
    await userEvent.clear(green);
    await userEvent.type(green, "0{Enter}");
    const blue = screen.getByRole("spinbutton", { name: "P3 blue" });
    await userEvent.clear(blue);
    await userEvent.type(blue, "0{Enter}");
    const red = screen.getByRole("spinbutton", { name: "P3 red" });
    await userEvent.clear(red);
    await userEvent.type(red, "1{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("color(display-p3 1 0 0)");
    expect(screen.getByText(/Outside sRGB/)).toHaveTextContent("Outside sRGB. Shown as #FF0000 in sRGB");
  });

  it("says when a P3 value is outside sRGB, and clips it when switching to Hex", async () => {
    const onValueChange = vi.fn();
    render(
      <ColorPicker
        defaultValue="color(display-p3 0.2 0.8 0.3)"
        p3Support="supported"
        onValueChange={onValueChange}
      />,
    );
    expect(screen.getByRole("tab", { name: "P3" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText(/Outside sRGB/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Hex" }));
    const hex = String(onValueChange.mock.lastCall?.[0]);
    expect(hex).toMatch(/^#[0-9A-F]{6}$/);
    expect(screen.getByRole("textbox", { name: "Hex" })).toHaveValue(hex);
    expect(screen.queryByText(/Outside sRGB/)).toBeNull();
    // Back to P3: the clipped colour is now inside sRGB.
    await userEvent.click(screen.getByRole("tab", { name: "P3" }));
    expect(screen.queryByText(/Outside sRGB/)).toBeNull();
  });

  it("shows the display's P3 support only in P3 mode, short, with why in its tooltip", async () => {
    const { rerender } = render(<ColorPicker value="#007AFF" format="hex" p3Support="supported" />);
    expect(screen.queryByText("This display shows P3")).toBeNull();
    rerender(<ColorPicker value="#007AFF" format="p3" p3Support="supported" />);
    expect(screen.getByText("This display shows P3")).toBeInTheDocument();
    expect(screen.getByText("P3 shown")).toBeInTheDocument();
    rerender(<ColorPicker value="#007AFF" format="p3" p3Support="unsupported" />);
    const why = "This display can't show P3: colours outside sRGB look clipped here";
    expect(screen.getByText(why)).toHaveClass("w-cp-sr");
    await userEvent.hover(screen.getByText("P3 clipped"));
    expect(await screen.findByRole("tooltip")).toHaveTextContent(why);
  });

  it("shows the display note and the gamut note together", () => {
    render(<ColorPicker value="color(display-p3 1 0 0)" p3Support="unsupported" />);
    expect(screen.getByText(/This display can't show P3/)).toBeInTheDocument();
    expect(screen.getByText(/Outside sRGB/)).toBeInTheDocument();
  });

  it("detects the display, follows it between displays, and knows when the browser can't draw P3", () => {
    let matches = true;
    const listeners = new Set<() => void>();
    vi.stubGlobal("matchMedia", (query: string) => ({
      get matches() {
        return query === "(color-gamut: p3)" && matches;
      },
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    }));
    vi.stubGlobal("CSS", { supports: () => true });
    const { unmount } = render(<ColorPicker value="#007AFF" format="p3" />);
    expect(screen.getByText("This display shows P3")).toBeInTheDocument();
    matches = false;
    act(() => listeners.forEach((fn) => fn()));
    expect(screen.getByText(/This display can't show P3/)).toBeInTheDocument();
    unmount();
    expect(listeners.size).toBe(0);
    vi.stubGlobal("CSS", { supports: () => false });
    render(<ColorPicker value="#007AFF" format="p3" />);
    expect(
      screen.getByText("This browser can't show P3: colours outside sRGB look clipped here"),
    ).toBeInTheDocument();
  });

  it("keeps the hue and alpha thumbs inside their tracks at both ends", async () => {
    render(<ColorPicker defaultValue="#FF0000" />);
    const hue = screen.getByRole("slider", { name: "Hue" });
    const alpha = screen.getByRole("slider", { name: "Alpha" });
    const left = (el: HTMLElement) => (el.querySelector("b") as HTMLElement).getAttribute("style");
    expect(left(hue)).toMatch(/left: calc\(0% \+ 7px\)/);
    expect(left(alpha)).toMatch(/left: calc\(100% - 7px\)/);
    hue.focus();
    await userEvent.keyboard("{End}");
    expect(left(hue)).toMatch(/left: calc\(100% - 7px\)/);
    alpha.focus();
    await userEvent.keyboard("{Home}");
    expect(left(alpha)).toMatch(/left: calc\(0% \+ 7px\)/);
    // jsdom simplifies the calc(); the centre is 7 px (the thumb radius) in from each end.
    // The gradient's end colours sit under the thumb's centre, not at the very edge.
    expect(hue.getAttribute("style")).toContain("#f00 7px");
    expect(hue.getAttribute("style")).toContain("#f00 calc(100% - 7px)");
  });

  it("maps the pointer to the inset range, so the ends are reachable", () => {
    const onValueChange = vi.fn();
    render(<ColorPicker defaultValue="#FF0000" onValueChange={onValueChange} />);
    const alpha = screen.getByRole("slider", { name: "Alpha" });
    alpha.getBoundingClientRect = () => ({ left: 0, top: 0, width: 114, height: 12 }) as DOMRect;
    fireEvent.pointerDown(alpha, { button: 0, clientX: 57, pointerId: 1 });
    expect(alpha).toHaveAttribute("aria-valuenow", "50");
    fireEvent.pointerDown(alpha, { button: 0, clientX: 3, pointerId: 1 });
    expect(alpha).toHaveAttribute("aria-valuenow", "0");
  });
});

describe("ColorPickerField", () => {
  it("opens the picker from the swatch and closes it with Escape, focus back on the swatch", async () => {
    const onValueChange = vi.fn();
    render(<ColorPickerField label="Fill" defaultValue="#007AFF" onValueChange={onValueChange} />);
    const chip = screen.getByRole("button", { name: "Fill: #007AFF. Open the colour picker" });
    await press(chip);
    const dialog = screen.getByRole("dialog", { name: "Fill colour" });
    expect(screen.getByRole("slider", { name: "Saturation and brightness" })).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(onValueChange).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{Escape}");
    expect(dialog).not.toBeInTheDocument();
    expect(chip).toHaveFocus();
  });

  it("takes a typed colour in any format, and puts back text that isn't one", async () => {
    render(<ColorPickerField label="Fill" defaultValue="#007AFF" />);
    const field = screen.getByRole("textbox", { name: "Fill" });
    await userEvent.clear(field);
    await userEvent.type(field, "oklch(70% 0.1 200){Enter}");
    expect(field).toHaveValue("oklch(70% 0.1 200)");
    await userEvent.clear(field);
    await userEvent.type(field, "blue-ish{Enter}");
    expect(field).toHaveValue("oklch(70% 0.1 200)");
  });
});
