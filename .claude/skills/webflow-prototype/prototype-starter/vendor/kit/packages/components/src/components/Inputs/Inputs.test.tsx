import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ColorPickerField } from "../Controls";
import { openLayerCount } from "../../lib/layers";
import { Combobox, NumberField, RadioGroup, TextArea, normalizeHex } from "./Inputs";

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

describe("NumberField", () => {
  it("steps with the arrow keys, ten at a time with Shift, and stays within its limits", async () => {
    const onValueChange = vi.fn();
    render(<NumberField label="Gap" defaultValue={8} min={0} max={20} onValueChange={onValueChange} />);
    screen.getByRole("spinbutton", { name: "Gap" }).focus();
    await userEvent.keyboard(
      "{ArrowUp}{Shift>}{ArrowUp}{/Shift}{Shift>}{ArrowDown}{ArrowDown}{ArrowDown}{/Shift}",
    );
    expect(onValueChange.mock.calls.map(([v]) => v)).toEqual([9, 19, 9, 0, 0]);
  });

  it("commits typed text on Enter and ignores text that is not a number", async () => {
    const onValueChange = vi.fn();
    render(<NumberField label="Size" defaultValue={16} onValueChange={onValueChange} />);
    const field = screen.getByRole("spinbutton");
    await userEvent.clear(field);
    await userEvent.type(field, "24{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith(24);
    await userEvent.clear(field);
    await userEvent.type(field, "abc{Enter}");
    expect(field).toHaveValue("24");
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it("keeps decimal steps exact", async () => {
    const onValueChange = vi.fn();
    render(<NumberField label="Line height" defaultValue={1.4} step={0.05} onValueChange={onValueChange} />);
    screen.getByRole("spinbutton").focus();
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(onValueChange.mock.calls.map(([v]) => v)).toEqual([1.45, 1.5]);
  });
});

describe("NumberField with units", () => {
  it("offers its units in a menu at its end, chosen with a real press", async () => {
    const onUnitChange = vi.fn();
    render(
      <NumberField
        label="Gap"
        defaultValue={8}
        unit="px"
        units={["px", "rem"]}
        onUnitChange={onUnitChange}
      />,
    );
    await press(screen.getByRole("button", { name: "Gap unit: px" }));
    expect(screen.getByRole("menu", { name: "Gap unit" })).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: "px" })).toHaveAttribute("aria-checked", "true");
    await press(screen.getByRole("menuitemradio", { name: "rem" }));
    expect(onUnitChange).toHaveBeenCalledWith("rem");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("shows no number as its none text, read-only, and hands other typed text to onText", async () => {
    const onText = vi.fn(() => true);
    const { rerender } = render(<NumberField label="Width" value={null} none="Auto" />);
    const field = screen.getByRole("spinbutton", { name: "Width" });
    expect(field).toHaveValue("Auto");
    expect(field).toHaveAttribute("readonly");
    expect(field).toHaveAttribute("aria-valuetext", "Auto");
    rerender(<NumberField label="Width" value={4} onText={onText} />);
    await userEvent.clear(field);
    await userEvent.type(field, "2rem{Enter}");
    expect(onText).toHaveBeenCalledWith("2rem");
  });
});

describe("ColorPickerField (ColorPickerField)", () => {
  it("accepts short and long hex without its #, and reverts anything else", async () => {
    const onValueChange = vi.fn();
    render(<ColorPickerField label="Fill" defaultValue="#000000" onValueChange={onValueChange} />);
    const field = screen.getByRole("textbox", { name: "Fill" });
    await userEvent.clear(field);
    await userEvent.type(field, "0af{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("#00AAFF");
    await userEvent.clear(field);
    await userEvent.type(field, "blue{Enter}");
    expect(field).toHaveValue("#00AAFF");
  });

  it("normalises hex", () => {
    expect([normalizeHex("#abc"), normalizeHex("007aff"), normalizeHex("#12"), normalizeHex("red")]).toEqual([
      "#AABBCC",
      "#007AFF",
      null,
      null,
    ]);
  });
});

describe("RadioGroup", () => {
  it("picks one, and the arrow keys move the choice", async () => {
    const onValueChange = vi.fn();
    render(
      <RadioGroup
        label="Output"
        onValueChange={onValueChange}
        options={[
          { value: "static", label: "Static" },
          { value: "server", label: "Server" },
        ]}
      />,
    );
    expect(screen.getByRole("radio", { name: "Static" })).toBeChecked();
    screen.getByRole("radio", { name: "Static" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("radio", { name: "Server" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Server" })).toHaveFocus();
    expect(onValueChange).toHaveBeenCalledWith("server");
  });
});

describe("RadioGroup cards", () => {
  it("draws cards with a fact and a reason, starts with none chosen, and picks with a real press", async () => {
    const onValueChange = vi.fn();
    render(
      <RadioGroup
        variant="card"
        label="Host"
        defaultValue={null}
        onValueChange={onValueChange}
        options={[
          { value: "a", label: "Alpha", icon: "cloud", meta: "Fast", hint: "The quick one." },
          {
            value: "b",
            label: "Beta",
            icon: "globe",
            hint: "The other one.",
            disabled: "Not for this project.",
          },
        ]}
      />,
    );
    const alpha = screen.getByRole("radio", { name: "Alpha" });
    const beta = screen.getByRole("radio", { name: "Beta" });
    expect(screen.getByRole("radiogroup", { name: "Host" })).toHaveClass("w-radios", "card");
    expect(alpha).not.toBeChecked();
    expect(alpha).toHaveAccessibleDescription(/Fast.*The quick one/);
    expect(beta).toHaveAccessibleDescription(/Not for this project/);
    await press(beta);
    expect(onValueChange).not.toHaveBeenCalled();
    await press(alpha);
    expect(onValueChange).toHaveBeenCalledWith("a");
    expect(alpha).toBeChecked();
  });
});

describe("Combobox", () => {
  it("suggests as you type; the arrows highlight one and Enter takes it", async () => {
    const onValueChange = vi.fn();
    render(
      <Combobox
        label="Font"
        options={["Inter", "Instrument Serif", "JetBrains Mono"]}
        onValueChange={onValueChange}
      />,
    );
    const field = screen.getByRole("combobox", { name: "Font" });
    await userEvent.type(field, "in");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Inter",
      "Instrument Serif",
      "JetBrains Mono",
    ]);
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(field).toHaveValue("Instrument Serif");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("draws its suggestions above the page, so a clipping panel never cuts them, and counts as a layer", async () => {
    const { container } = render(
      <div style={{ overflow: "hidden", width: 80 }}>
        <Combobox label="Name" options={["aria-describedby", "aria-label"]} />
      </div>,
    );
    await userEvent.type(screen.getByRole("combobox", { name: "Name" }), "aria");
    const list = screen.getByRole("listbox");
    expect(container.contains(list)).toBe(false);
    expect(list.parentElement).toBe(document.body);
    expect(list).toHaveClass("w-pop");
    expect(openLayerCount()).toBe(1);
    await userEvent.keyboard("{Escape}");
    expect(openLayerCount()).toBe(0);
  });

  it("picks a suggestion with a real press, keeping focus in the field", async () => {
    render(<Combobox label="Font" options={["Inter", "Instrument Serif"]} />);
    const field = screen.getByRole("combobox", { name: "Font" });
    await userEvent.type(field, "ins");
    await press(screen.getByRole("option", { name: "Instrument Serif" }));
    expect(field).toHaveValue("Instrument Serif");
    expect(field).toHaveFocus();
  });

  it("keeps what was typed when nothing is highlighted: Enter closes the list and leaves the text", async () => {
    render(<Combobox label="Font" options={["Inter", "Instrument Serif"]} />);
    const field = screen.getByRole("combobox");
    await userEvent.type(field, "In");
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    await userEvent.keyboard("{Enter}");
    expect(field).toHaveValue("In");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });
});

describe("Combobox, as Base UI's", () => {
  const FONTS = ["Inter", "Instrument Serif", "JetBrains Mono"];

  it("is a combobox that controls its listbox, pointing at the highlighted suggestion only once there is one", async () => {
    render(<Combobox label="Font" options={FONTS} />);
    const field = screen.getByRole("combobox", { name: "Font" });
    expect(field).toHaveAttribute("aria-expanded", "false");
    expect(field).not.toHaveAttribute("aria-controls");
    await userEvent.type(field, "in");
    const list = screen.getByRole("listbox", { name: "Font" });
    expect(field).toHaveAttribute("aria-expanded", "true");
    expect(field).toHaveAttribute("aria-controls", list.id);
    expect(field).not.toHaveAttribute("aria-activedescendant");
    await userEvent.keyboard("{ArrowDown}");
    expect(field).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: "Inter" }).id);
    expect(screen.getByRole("option", { name: "Inter" })).toHaveAttribute("aria-selected", "true");
  });

  it("opens on an arrow key with nothing highlighted, and wraps through the field between last and first", async () => {
    render(<Combobox label="Font" options={FONTS} />);
    const field = screen.getByRole("combobox");
    field.focus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(field).not.toHaveAttribute("aria-activedescendant");
    await userEvent.keyboard("{ArrowUp}");
    expect(screen.getByRole("option", { name: "JetBrains Mono" })).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowDown}");
    expect(field).not.toHaveAttribute("aria-activedescendant");
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("option", { name: "Inter" })).toHaveAttribute("aria-selected", "true");
  });

  it("closes on the first Escape, clears on the second, and lets the third go on to what it sits in", async () => {
    const outer = vi.fn();
    render(
      // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- listens for the Escape that gets out
      <div onKeyDown={(e) => e.key === "Escape" && outer()}>
        <Combobox label="Font" options={FONTS} />
      </div>,
    );
    const field = screen.getByRole("combobox");
    await userEvent.type(field, "in");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(field).toHaveValue("in");
    await userEvent.keyboard("{Escape}");
    expect(field).toHaveValue("");
    expect(outer).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    expect(outer).toHaveBeenCalledTimes(1);
  });

  it("says when nothing matches, as a polite status, and Escape closes it", async () => {
    render(<Combobox label="Font" options={FONTS} empty="No fonts match" />);
    const field = screen.getByRole("combobox");
    await userEvent.type(field, "zz");
    expect(screen.getByRole("status")).toHaveTextContent("No fonts match");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(field).toHaveValue("zz");
  });

  it("keeps Home and End for the caret, leaving the highlight where it is", async () => {
    render(<Combobox label="Font" options={FONTS} />);
    const field = screen.getByRole<HTMLInputElement>("combobox");
    await userEvent.type(field, "in{ArrowDown}{Home}");
    expect(field.selectionStart).toBe(0);
    expect(screen.getByRole("option", { name: "Inter" })).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{End}");
    expect(field.selectionStart).toBe(2);
    expect(screen.getByRole("option", { name: "Inter" })).toHaveAttribute("aria-selected", "true");
  });
});

describe("RadioGroup, as Base UI's", () => {
  const OPTIONS = [
    { value: "a", label: "Alpha" },
    { value: "b", label: "Beta", disabled: true },
    { value: "c", label: "Gamma" },
    { value: "d", label: "Delta" },
  ];
  const radio = (name: string) => screen.getByRole("radio", { name });

  it("chooses as the arrow keys move, all four of them, and wraps at both ends", async () => {
    render(<RadioGroup label="Pick" options={OPTIONS} defaultValue="d" />);
    radio("Delta").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(radio("Alpha")).toBeChecked();
    expect(radio("Alpha")).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(radio("Delta")).toBeChecked();
    await userEvent.keyboard("{ArrowUp}");
    expect(radio("Gamma")).toBeChecked();
  });

  it("passes over a radio that can't be chosen", async () => {
    render(<RadioGroup label="Pick" options={OPTIONS} />);
    radio("Alpha").focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(radio("Gamma")).toBeChecked();
    expect(radio("Beta")).not.toBeChecked();
  });

  it("goes to the first and last radio that can be chosen with Home and End", async () => {
    render(<RadioGroup label="Pick" options={OPTIONS} defaultValue="c" />);
    radio("Gamma").focus();
    await userEvent.keyboard("{End}");
    expect(radio("Delta")).toBeChecked();
    await userEvent.keyboard("{Home}");
    expect(radio("Alpha")).toBeChecked();
    expect(radio("Alpha")).toHaveFocus();
  });

  it("is one Tab stop: the chosen radio, or the first that can be chosen when none is", async () => {
    const { unmount } = render(<RadioGroup label="Pick" options={OPTIONS} defaultValue="c" />);
    await userEvent.tab();
    expect(radio("Gamma")).toHaveFocus();
    expect(screen.getAllByRole("radio").filter((r) => r.tabIndex === 0)).toEqual([radio("Gamma")]);
    unmount();
    render(<RadioGroup label="Pick" options={OPTIONS.slice(1)} defaultValue={null} />);
    await userEvent.tab();
    expect(radio("Gamma")).toHaveFocus();
    expect(radio("Gamma")).not.toBeChecked();
  });

  it("chooses with Space, never Enter, and lets shortcuts with a modifier pass", async () => {
    const onValueChange = vi.fn();
    render(<RadioGroup label="Pick" options={OPTIONS} defaultValue={null} onValueChange={onValueChange} />);
    radio("Alpha").focus();
    await userEvent.keyboard("{Enter}");
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{Meta>}{ArrowDown}{/Meta}");
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.keyboard(" ");
    expect(onValueChange).toHaveBeenCalledWith("a");
  });
});

describe("TextArea", () => {
  afterEach(() => vi.restoreAllMocks());
  const STYLE = { lineHeight: "16px", padding: "8px", boxSizing: "border-box" } as const;
  // jsdom lays nothing out: each line of text is 16 px, plus the 8 px padding above and below.
  const lines = () =>
    vi.spyOn(HTMLTextAreaElement.prototype, "scrollHeight", "get").mockImplementation(function (
      this: HTMLTextAreaElement,
    ) {
      return this.value.split("\n").length * 16 + 16;
    });

  it("grows with its text, with no scrollbar while it grows", async () => {
    lines();
    render(<TextArea aria-label="Notes" style={STYLE} />);
    const area = screen.getByRole("textbox", { name: "Notes" });
    await userEvent.type(area, "one{Enter}two{Enter}three");
    expect(area.style.height).toBe("64px");
    expect(area.style.overflowY).toBe("hidden");
  });

  it("stops at maxRows, then scrolls", async () => {
    lines();
    render(<TextArea aria-label="Notes" style={STYLE} maxRows={4} defaultValue={"1\n2\n3\n4\n5\n6"} />);
    const area = screen.getByRole("textbox", { name: "Notes" });
    expect(area.style.height).toBe("80px");
    expect(area.style.overflowY).toBe("auto");
  });

  it("keeps minRows however little it holds", () => {
    lines();
    render(<TextArea aria-label="Notes" style={STYLE} minRows={3} />);
    const area = screen.getByRole("textbox", { name: "Notes" });
    expect(area).toHaveAttribute("rows", "3");
    expect(area.style.minHeight).toBe("64px");
  });
});
