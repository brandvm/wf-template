import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Disclosure } from "./Disclosure";

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

describe("Disclosure", () => {
  it("opens and closes its body with a real press, and says so", async () => {
    const onOpenChange = vi.fn();
    render(
      <Disclosure summary={<span>Fix the loader</span>} onOpenChange={onOpenChange}>
        <p>Details</p>
      </Disclosure>,
    );
    const head = screen.getByRole("button", { name: "Fix the loader" });
    expect(head).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Details")).toBeNull();
    await press(head);
    expect(head).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Details")).toBeVisible();
    expect(head.getAttribute("aria-controls")).toBe(screen.getByText("Details").parentElement?.id);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    await press(head);
    expect(head).toHaveAttribute("aria-expanded", "false");
  });

  it("opens with Enter, keeps a controlled state, and is plain text without a body", async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <Disclosure summary="Push" open={false} onOpenChange={onOpenChange} chevron="end" as="li">
        body
      </Disclosure>,
    );
    const user = userEvent.setup();
    screen.getByRole("button", { name: "Push" }).focus();
    await user.keyboard("{Enter}");
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole("button", { name: "Push" })).toHaveAttribute("aria-expanded", "false");
    rerender(<Disclosure summary="Nothing to open" />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("Nothing to open")).toHaveClass("hd");
  });
});
