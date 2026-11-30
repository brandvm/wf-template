import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChecklistGroup, ChecklistRow, KindMark, StateTag } from "./Checklist";

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

describe("ChecklistRow", () => {
  it("ticks, selects and runs with real presses", async () => {
    const onToggle = vi.fn();
    const onSelect = vi.fn();
    const onRun = vi.fn();
    render(
      <ChecklistGroup title="Monthly health check" count="0 of 2">
        <ChecklistRow
          kind="check"
          state="todo"
          text="No broken links"
          meta="Failed · 3 Dec"
          onToggle={onToggle}
          onSelect={onSelect}
          run={{ onRun }}
        />
      </ChecklistGroup>,
    );
    await press(screen.getByRole("checkbox", { name: "Tick: No broken links" }));
    expect(onToggle).toHaveBeenCalledWith(true);
    await press(screen.getByRole("button", { name: /^No broken links/ }));
    expect(onSelect).toHaveBeenCalledOnce();
    await press(screen.getByRole("button", { name: "Run: No broken links" }));
    expect(onRun).toHaveBeenCalledOnce();
    expect(screen.getByRole("list", { name: "Monthly health check" })).toBeInTheDocument();
    expect(screen.getByText("0 of 2")).toBeInTheDocument();
  });

  it("can't be ticked without onToggle, and shows a spinner while running", () => {
    render(
      <ChecklistRow
        kind="ask"
        state="waiting"
        text="A cookie banner?"
        run={{ onRun: () => {}, running: true }}
      />,
    );
    expect(screen.getByRole("checkbox")).toBeDisabled();
    expect(screen.getByRole("status", { name: "Running: A cookie banner?" })).toBeInTheDocument();
    expect(screen.getByText("Waiting")).toBeInTheDocument();
  });

  it("marks the selected row and its state", () => {
    render(<ChecklistRow kind="person" state="done" text="Backups made" selected />);
    const row = screen.getByRole("listitem");
    expect(row).toHaveClass("on", "done");
    expect(screen.getByRole("checkbox", { name: "Untick: Backups made" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });
});

describe("KindMark and StateTag", () => {
  it("names each kind and says nothing for To do", () => {
    const { container } = render(
      <>
        <KindMark kind="claude" />
        <KindMark kind="ask" />
        <StateTag state="todo" />
        <StateTag state="review" />
      </>,
    );
    expect(screen.getByRole("img", { name: "Claude's" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Ask the client" })).toBeInTheDocument();
    expect(container.querySelectorAll(".w-tag")).toHaveLength(1);
    expect(screen.getByText("To review")).toBeInTheDocument();
  });
});
