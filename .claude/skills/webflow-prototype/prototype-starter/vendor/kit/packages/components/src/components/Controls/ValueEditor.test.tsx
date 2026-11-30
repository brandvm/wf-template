import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ValueEditor, ValueField, recogniseValue } from "./ValueEditor";

const VARS = [
  { name: "space/md", value: "24px", type: "size" },
  { name: "space/lg", value: "40px", type: "size" },
  { name: "brand/blue", value: "#007AFF", type: "color" },
  { name: "ink", value: "#111111", type: "color" },
];
const editor = () => screen.getByRole("combobox", { name: "Value" }) as HTMLTextAreaElement;
const result = () => screen.getByRole("status");
const builder = (name: string) => screen.getByRole("button", { name });

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

describe("ValueEditor", () => {
  it("colours the syntax: functions, numbers and units, variables and strings", () => {
    const { container } = render(
      <ValueEditor
        onApply={() => {}}
        defaultValue={'clamp(1rem, var(--space-md), 2vw) "x"'}
        variables={VARS}
      />,
    );
    const pre = container.querySelector(".w-ve-hl") as HTMLElement;
    expect(pre).toHaveAttribute("aria-hidden", "true");
    expect([...pre.querySelectorAll(".fn")].map((e) => e.textContent)).toEqual(["clamp"]);
    expect([...pre.querySelectorAll(".vr")].map((e) => e.textContent)).toEqual(["var", "--space-md"]);
    expect([...pre.querySelectorAll(".un")].map((e) => e.textContent)).toEqual(["rem", "vw"]);
    expect(pre.querySelector(".st")).toHaveTextContent('"x"');
  });

  it("works out the result live, and says when it can't", async () => {
    render(<ValueEditor onApply={() => {}} defaultValue="calc(var(--space-md) * 2)" variables={VARS} />);
    expect(result()).toHaveTextContent("= 48px at 1440 wide");
    await userEvent.clear(editor());
    await userEvent.type(editor(), "auto");
    expect(result()).toHaveTextContent("Can't preview");
    expect(result()).toHaveTextContent("Can't preview “auto”");
  });

  it("shows a fluid value at several widths", () => {
    render(
      <ValueEditor onApply={() => {}} defaultValue="clamp(1rem, 2.5vw, 2rem)" previewWidths={[375, 1000]} />,
    );
    expect(screen.getByLabelText("At other widths")).toHaveTextContent("16px at 375");
    expect(screen.getByLabelText("At other widths")).toHaveTextContent("25px at 1000");
  });

  it("suggests variables after var(, moving with the arrow keys and inserting with Enter", async () => {
    render(<ValueEditor onApply={() => {}} variables={VARS} />);
    await userEvent.type(editor(), "calc(var(");
    expect(editor()).toHaveAttribute("aria-expanded", "true");
    const options = screen.getAllByRole("option");
    expect(options.map((o) => o.querySelector(".tx")?.textContent)).toEqual([
      "--space-md",
      "--space-lg",
      "--brand-blue",
      "--ink",
    ]);
    expect(options[0]).toHaveTextContent("24px");
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getAllByRole("option")[1]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Enter}");
    expect(editor()).toHaveValue("calc(var(--space-lg)");
    expect(editor().selectionStart).toBe("calc(var(--space-lg)".length);
    expect(editor()).toHaveAttribute("aria-expanded", "false");
    await userEvent.type(editor(), " / 2)");
    expect(result()).toHaveTextContent("= 20px at 1440 wide");
  });

  it("filters suggestions as you type a name, inserts with Tab, and closes them with Escape", async () => {
    const onCancel = vi.fn();
    render(<ValueEditor onApply={() => {}} onCancel={onCancel} variables={VARS} />);
    await userEvent.type(editor(), "var(--br");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    await userEvent.keyboard("{Tab}");
    expect(editor()).toHaveValue("var(--brand-blue)");
    expect(result()).toHaveTextContent("= #007AFF");
    await userEvent.type(editor(), " var(");
    expect(screen.getAllByRole("option")).toHaveLength(4);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("does not add a closing bracket when one is already there", async () => {
    render(<ValueEditor onApply={() => {}} variables={VARS} defaultValue="var()" />);
    editor().focus();
    editor().setSelectionRange(4, 4);
    await userEvent.type(editor(), "in", { initialSelectionStart: 4, initialSelectionEnd: 4 });
    await userEvent.keyboard("{Enter}");
    expect(editor()).toHaveValue("var(--ink)");
  });

  it("builds a fluid clamp from four fields, writing at once into an empty value", async () => {
    render(<ValueEditor onApply={() => {}} viewportWidth={1440} />);
    expect(builder("Fluid")).toHaveAttribute("aria-pressed", "false");
    // What it does is its description and tooltip, not a paragraph in the panel.
    expect(builder("Fluid")).toHaveAccessibleDescription(/Writes clamp\(\)\./);
    await press(builder("Fluid"));
    expect(builder("Fluid")).toHaveAttribute("aria-pressed", "true");
    expect(editor()).toHaveValue("clamp(1rem, 0.8239rem + 0.7512vw, 1.5rem)");
    expect(result()).toHaveTextContent("= 24px at 1440 wide");
    const from = screen.getByRole("spinbutton", { name: "From window width" });
    await userEvent.clear(from);
    await userEvent.type(from, "320{Enter}");
    expect(editor()).toHaveValue("clamp(1rem, 0.8571rem + 0.7143vw, 1.5rem)");
    const to = screen.getByRole("spinbutton", { name: "To window width" });
    await userEvent.clear(to);
    await userEvent.type(to, "320{Enter}");
    expect(screen.getByText("The two widths need to differ.")).toBeInTheDocument();
    // Pressing it again closes it, and leaves the value as it is.
    await press(builder("Fluid"));
    expect(screen.queryByRole("spinbutton", { name: "To window width" })).toBeNull();
    expect(editor()).toHaveValue("clamp(1rem, 0.8571rem + 0.7143vw, 1.5rem)");
  });

  it("never replaces a value you typed until you say so", async () => {
    render(<ValueEditor onApply={() => {}} variables={VARS} defaultValue="calc(100% - 2rem)" />);
    await press(builder("Scale"));
    expect(editor()).toHaveValue("calc(100% - 2rem)");
    // It shows what it would write instead.
    expect(screen.getByText("calc(var(--space-md) * 2)")).toBeInTheDocument();
    const times = screen.getByRole("spinbutton", { name: "Times" });
    await userEvent.clear(times);
    await userEvent.type(times, "0.5{Enter}");
    expect(editor()).toHaveValue("calc(100% - 2rem)");
    expect(screen.getByText("calc(var(--space-md) / 2)")).toBeInTheDocument();
    await press(screen.getByRole("button", { name: "Replace value" }));
    expect(editor()).toHaveValue("calc(var(--space-md) / 2)");
    expect(result()).toHaveTextContent("= 12px");
    // Linked now: its fields write the value.
    await press(
      within(screen.getByRole("radiogroup", { name: "Variable" })).getByRole("radio", { name: "space/lg" }),
    );
    expect(editor()).toHaveValue("calc(var(--space-lg) / 2)");
    // Typing by hand unlinks it again: the fields stop writing.
    await userEvent.type(editor(), " ");
    await press(
      within(screen.getByRole("radiogroup", { name: "Variable" })).getByRole("radio", { name: "space/md" }),
    );
    expect(editor()).toHaveValue("calc(var(--space-lg) / 2) ");
    expect(screen.getByRole("button", { name: "Replace value" })).toBeInTheDocument();
  });

  it("reopens a value in the builder that made it, with its fields read back", () => {
    const { unmount } = render(
      <ValueEditor onApply={() => {}} defaultValue="clamp(1rem, 0.8571rem + 0.7143vw, 1.5rem)" />,
    );
    expect(builder("Fluid")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("spinbutton", { name: "From window width" })).toHaveValue("320");
    expect(screen.getByRole("spinbutton", { name: "To window width" })).toHaveValue("1440");
    expect(screen.getByRole("spinbutton", { name: "Smallest size" })).toHaveValue("16");
    // Exact, so linked: nothing to replace.
    expect(screen.queryByRole("button", { name: "Replace value" })).toBeNull();
    unmount();

    render(
      <ValueEditor
        onApply={() => {}}
        variables={VARS}
        defaultValue="color-mix(in oklch, var(--ink) 30%, var(--brand-blue))"
      />,
    );
    expect(builder("Mix")).toHaveAttribute("aria-pressed", "true");
    expect(
      within(screen.getByRole("radiogroup", { name: "First colour" })).getByRole("radio", { name: "ink" }),
    ).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("spinbutton", { name: "Amount of the first colour" })).toHaveValue("30");
  });

  it("builds a colour mix and min or max", async () => {
    render(<ValueEditor onApply={() => {}} variables={VARS} />);
    await press(builder("Mix"));
    expect(editor()).toHaveValue("color-mix(in oklch, var(--brand-blue) 50%, var(--ink))");
    const first = screen.getByRole("radiogroup", { name: "First colour" });
    expect(
      within(first).getByRole("radio", { name: "ink" }).querySelector<HTMLElement>(".w-swatch")?.style
        .background,
    ).toBe("rgb(17, 17, 17)");
    expect(result()).toHaveTextContent(/^= #[0-9A-F]{6}$/);
    await press(
      within(screen.getByRole("radiogroup", { name: "Second colour" })).getByRole("radio", {
        name: "brand/blue",
      }),
    );
    expect(editor()).toHaveValue("color-mix(in oklch, var(--brand-blue) 50%, var(--brand-blue))");
    expect(result()).toHaveTextContent("= #007AFF");
    // Another builder on a value the last one made: still yours until you replace it.
    await press(builder("Min / max"));
    await press(screen.getByRole("button", { name: "Replace value" }));
    expect(editor()).toHaveValue("min(var(--space-md), 600px)");
    await press(
      within(screen.getByRole("radiogroup", { name: "Which one" })).getByRole("radio", { name: "Larger" }),
    );
    const second = screen.getByRole("textbox", { name: "Second value" });
    await userEvent.clear(second);
    await userEvent.type(second, "10vw");
    expect(editor()).toHaveValue("max(var(--space-md), 10vw)");
    expect(result()).toHaveTextContent("= 144px at 1440 wide");
  });

  it("says so when a builder has no variables to work with", async () => {
    render(<ValueEditor onApply={() => {}} />);
    await press(builder("Mix"));
    expect(screen.getByText("There are no colour variables yet.")).toBeInTheDocument();
  });

  it("applies with the button or Cmd+Enter, and cancels", async () => {
    const onApply = vi.fn();
    const onCancel = vi.fn();
    render(<ValueEditor onApply={onApply} onCancel={onCancel} defaultValue="1px" />);
    await userEvent.type(editor(), "{Meta>}{Enter}{/Meta}");
    expect(onApply).toHaveBeenLastCalledWith("1px");
    await userEvent.type(editor(), "{Backspace}{Backspace}{Backspace}2rem");
    await press(screen.getByRole("button", { name: "Apply" }));
    expect(onApply).toHaveBeenLastCalledWith("2rem");
    await press(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalled();
  });
});

describe("recogniseValue", () => {
  it("reads each builder's value back, exactly or as a close start", () => {
    expect(recogniseValue("clamp(1rem, 0.8239rem + 0.7512vw, 1.5rem)")).toMatchObject({
      builder: "fluid",
      exact: true,
      fields: { fluid: { minSize: 16, maxSize: 24, minWidth: 375, maxWidth: 1440 } },
    });
    expect(recogniseValue("clamp(1rem, 2.5vw, 2rem)")).toMatchObject({
      builder: "fluid",
      exact: true,
      fields: { fluid: { minWidth: 640, maxWidth: 1280 } },
    });
    // Widths that don't come out whole: a close start, and replacing the value is a choice.
    expect(recogniseValue("clamp(1rem, 0.9rem + 1.234vw, 2rem)")).toMatchObject({
      builder: "fluid",
      exact: false,
    });
    expect(recogniseValue("calc(var(--space-md) / 4)", VARS)).toMatchObject({
      builder: "scale",
      exact: true,
      fields: { scale: { variable: "space/md", factor: 0.25 } },
    });
    expect(recogniseValue("calc(var(--unknown) * 2)", VARS)).toBeNull();
    expect(recogniseValue("max(50%, min(10vw, 4rem))")).toMatchObject({
      builder: "pick",
      exact: true,
      fields: { pick: { which: "Larger", first: "50%", second: "min(10vw, 4rem)" } },
    });
    expect(recogniseValue("min(1px, 2px, 3px)")).toBeNull();
    expect(recogniseValue("24px")).toBeNull();
  });
});

describe("ValueField", () => {
  it("opens the editor with Option+Enter and applies back into the field", async () => {
    const onValueChange = vi.fn();
    render(
      <ValueField label="Font size" defaultValue="16px" variables={VARS} onValueChange={onValueChange} />,
    );
    const field = screen.getByRole("textbox", { name: "Font size" });
    field.focus();
    await userEvent.keyboard("{Alt>}{Enter}{/Alt}");
    expect(screen.getByRole("dialog", { name: "Edit Font size" })).toBeInTheDocument();
    const area = screen.getByRole("combobox", { name: "Font size" });
    expect(area).toHaveFocus();
    await userEvent.clear(area);
    await userEvent.type(area, "clamp(1rem, 2vw, 2rem)");
    await press(screen.getByRole("button", { name: "Apply" }));
    expect(onValueChange).toHaveBeenLastCalledWith("clamp(1rem, 2vw, 2rem)");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(field).toHaveValue("clamp(1rem, 2vw, 2rem)");
    expect(field).toHaveFocus();
  });

  it("opens from the expand button, and Cancel keeps the old value", async () => {
    render(<ValueField label="Gap" defaultValue="8px" />);
    const button = screen.getByRole("button", { name: "Edit Gap in the value editor" });
    await press(button);
    await userEvent.type(screen.getByRole("combobox", { name: "Gap" }), "0");
    await press(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("textbox", { name: "Gap" })).toHaveValue("8px");
    expect(button).toHaveFocus();
  });
});
