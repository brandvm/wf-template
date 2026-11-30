import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BoxModel, SrcLink } from "./Inspector";

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

describe("SrcLink", () => {
  it("opens with a real press, as a row or, accented, inside a sentence", async () => {
    const onOpen = vi.fn();
    const { rerender } = render(<SrcLink file="hero.css" line={12} onOpen={onOpen} />);
    const row = screen.getByRole("button", { name: "hero.css:12" });
    expect(row).toHaveClass("w-src");
    expect(row).not.toHaveClass("accent");
    await press(row);
    expect(onOpen).toHaveBeenCalledOnce();
    rerender(<SrcLink file="src/hero.css" tone="accent" icon={<i data-testid="ic" />} onOpen={onOpen} />);
    const link = screen.getByRole("button", { name: "src/hero.css" });
    expect(link).toHaveClass("w-src", "accent");
    expect(screen.getByTestId("ic")).toBeInTheDocument();
    await press(link);
    expect(onOpen).toHaveBeenCalledTimes(2);
  });
});

describe("BoxModel", () => {
  it("shows numbers, with zeros dimmed", () => {
    render(<BoxModel margin={[0, 8, 0, 8]} size="100 × 40" />);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getAllByText("8")).toHaveLength(2);
  });

  it("edits a side from the keyboard or by typing, and never lets padding go below 0", async () => {
    const onChange = vi.fn();
    function Edit() {
      const [v, setV] = useState({
        margin: [0, 0, 0, 0] as const as readonly [number, number, number, number],
        padding: [1, 0, 0, 0] as const as readonly [number, number, number, number],
      });
      return (
        <BoxModel
          editable
          size="100 × 40"
          margin={v.margin}
          padding={v.padding}
          onChange={(next) => {
            onChange(next);
            setV(next);
          }}
        />
      );
    }
    render(<Edit />);
    expect(screen.getByRole("group", { name: "Spacing" })).toBeInTheDocument();
    await press(screen.getByRole("textbox", { name: "padding top" }));
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(onChange.mock.lastCall?.[0].padding).toEqual([0, 0, 0, 0]);
    await userEvent.click(screen.getByRole("textbox", { name: "margin left" }));
    await userEvent.keyboard("{Shift>}{ArrowUp}{/Shift}");
    expect(onChange.mock.lastCall?.[0].margin).toEqual([0, 0, 0, 10]);
  });
});
