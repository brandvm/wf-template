import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { Switch } from "../Switch/Switch";
import { Dot } from "../Status/Status";
import { FootRow } from "./List";

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

describe("FootRow", () => {
  it("is a static line without onClick", () => {
    render(
      <FootRow hint="localhost:3000">
        <Dot tone="ok" />
        Dev server
      </FootRow>,
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("localhost:3000")).toBeInTheDocument();
  });

  it("is a button with onClick, saying whether what it opens is open", async () => {
    const onClick = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    const { rerender } = render(
      <FootRow ref={ref} hint="Running" onClick={onClick} expanded={false} label="Dev server, running">
        <Dot tone="ok" />
        Dev server
      </FootRow>,
    );
    const row = screen.getByRole("button", { name: "Dev server, running" });
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(ref.current).toBe(row);
    await userEvent.click(row);
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(
      <FootRow ref={ref} hint="Running" onClick={onClick} expanded label="Dev server, running">
        Dev server
      </FootRow>,
    );
    expect(row).toHaveAttribute("aria-expanded", "true");
  });

  it("works from the keyboard", async () => {
    const onClick = vi.fn();
    render(<FootRow onClick={onClick}>Dev server</FootRow>);
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Dev server" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("puts the leading status before the name, and colours a status icon by its tone", () => {
    const { container } = render(
      <FootRow leading={<Dot tone="ok" />} tone="warn" hint="localhost:3000">
        Dev server
      </FootRow>,
    );
    const row = container.querySelector(".w-frow");
    // The status sits in its own slot, so a dot turning into a spinner never moves the words after it.
    expect(row?.firstElementChild).toHaveClass("lead");
    expect(row?.firstElementChild?.firstElementChild).toHaveClass("w-dot");
    expect(row).toHaveClass("warn");
  });

  it("has a hint that is a button of its own beside a switch, opened with a real press", async () => {
    const onClick = vi.fn();
    const onSwitch = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    const { container } = render(
      <FootRow
        leading={<Switch label="Push on save" checked={false} onCheckedChange={onSwitch} />}
        hint={{
          text: "Clash with Ana",
          tone: "warn",
          busy: true,
          onClick,
          expanded: false,
          label: "Push history. Clash with Ana",
          ref,
        }}
      >
        Push on save
      </FootRow>,
    );
    const hint = screen.getByRole("button", { name: "Push history. Clash with Ana" });
    expect(ref.current).toBe(hint);
    expect(hint).toHaveClass("w-frow-hint", "warn");
    expect(hint).toHaveAttribute("aria-expanded", "false");
    expect(hint.querySelector(".w-spin")).not.toBeNull();
    // The row itself is not a button: the hint and the switch are the controls.
    expect(container.querySelector(".w-frow")?.tagName).toBe("DIV");
    await press(hint);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onSwitch).not.toHaveBeenCalled();
    await press(screen.getByRole("switch", { name: "Push on save" }));
    expect(onSwitch).toHaveBeenCalledWith(true);
  });

  it("draws a toned hint as quiet text inside a row that is a button, never a button in a button", () => {
    render(
      <FootRow onClick={() => {}} hint={{ text: "Failed", tone: "err", onClick: () => {} }}>
        Dev server
      </FootRow>,
    );
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByText("Failed").closest("small")).toHaveClass("w-frow-hint", "err");
  });
});
