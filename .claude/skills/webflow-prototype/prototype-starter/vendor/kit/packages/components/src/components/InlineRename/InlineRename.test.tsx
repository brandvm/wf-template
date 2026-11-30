import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { InlineRename } from "./InlineRename";

describe("InlineRename", () => {
  it("takes focus with the stem selected, keeps a name on Enter, and drops it on Escape", async () => {
    const onCommit = vi.fn();
    const onCancel = vi.fn();
    const user = userEvent.setup();
    const { unmount } = render(
      <InlineRename
        defaultValue="hero.css"
        label="Rename hero.css"
        select="stem"
        onCommit={onCommit}
        onCancel={onCancel}
      />,
    );
    const input = screen.getByRole("textbox", { name: "Rename hero.css" }) as HTMLInputElement;
    expect(input).toHaveFocus();
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 4]);
    await user.keyboard("banner{Enter}");
    expect(onCommit).toHaveBeenCalledWith("banner.css");
    unmount();

    render(<InlineRename defaultValue="a" label="Rename a" onCommit={onCommit} onCancel={onCancel} />);
    await user.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("says why a name can't be used, stays open on Enter, and cancels when the pointer leaves it", async () => {
    const onCommit = vi.fn();
    const onCancel = vi.fn();
    const user = userEvent.setup();
    render(
      <>
        <InlineRename
          defaultValue="a"
          label="Rename a"
          transform={(t) => t.replace(/\s+/g, "-")}
          validate={(n) => (n === "taken" ? "That name is taken" : null)}
          onCommit={onCommit}
          onCancel={onCancel}
        />
        <p>elsewhere</p>
      </>,
    );
    await user.keyboard("{Control>}a{/Control}taken{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent("That name is taken");
    expect(onCommit).not.toHaveBeenCalled();
    await user.pointer([
      { keys: "[MouseLeft>]", target: screen.getByText("elsewhere") },
      { keys: "[/MouseLeft]" },
    ]);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
