import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { OpenEditors } from "./OpenEditors";

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

const EDITORS = [
  { path: "src/components/Hero.astro", dirty: true },
  { path: "README.md" },
  { path: "a.css" },
];

describe("OpenEditors", () => {
  it("closes from each row's close button with a real press, without showing the file", async () => {
    const onClose = vi.fn();
    const onActivate = vi.fn();
    render(<OpenEditors editors={EDITORS} active="README.md" onActivate={onActivate} onClose={onClose} />);
    await press(screen.getByRole("button", { name: "Close a.css" }));
    expect(onClose).toHaveBeenCalledWith("a.css");
    expect(onActivate).not.toHaveBeenCalled();
  });

  it("shows the open file's close, reveals the others on hover, and keeps an unsaved dot in Close's place", () => {
    render(<OpenEditors editors={EDITORS} active="README.md" onActivate={vi.fn()} onClose={vi.fn()} />);
    const open = screen.getByRole("button", { name: "Close README.md" });
    expect(open).toHaveClass("w-ib", "xs", "reveal", "shown");
    expect(screen.getByRole("button", { name: "Close a.css" })).not.toHaveClass("shown");
    const dirty = screen.getByRole("button", { name: "Close Hero.astro, not saved" });
    expect(dirty).toHaveClass("has-idle");
    expect(dirty.querySelector(".idle .w-dot")).not.toBeNull();
  });

  it("saves and closes all from its header's icon buttons, disabled when there is nothing to do", async () => {
    const onSaveAll = vi.fn();
    const onCloseAll = vi.fn();
    const { rerender } = render(
      <OpenEditors
        editors={EDITORS}
        onActivate={vi.fn()}
        onClose={vi.fn()}
        onSaveAll={onSaveAll}
        onCloseAll={onCloseAll}
      />,
    );
    const save = screen.getByRole("button", { name: "Save all" });
    expect(save).toHaveClass("w-ib", "sm");
    expect(save.closest(".w-files-head")).not.toBeNull();
    await press(save);
    await press(screen.getByRole("button", { name: "Close all" }));
    expect(onSaveAll).toHaveBeenCalled();
    expect(onCloseAll).toHaveBeenCalled();
    rerender(
      <OpenEditors
        editors={[]}
        onActivate={vi.fn()}
        onClose={vi.fn()}
        onSaveAll={onSaveAll}
        onCloseAll={onCloseAll}
      />,
    );
    expect(screen.getByRole("button", { name: "Save all" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Close all" })).toBeDisabled();
  });
});
