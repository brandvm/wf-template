import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Chip } from "./Chips";

/** A press and release where the mouse would be, not a .click(). */
async function press(el: Element) {
  await userEvent.setup().pointer([
    { keys: "[MouseLeft>]", target: el },
    { keys: "[/MouseLeft]", target: el },
  ]);
}

describe("Chip", () => {
  it("removes with a real press on its ×, and has no × without onRemove", async () => {
    const onRemove = vi.fn();
    const { rerender } = render(<Chip onRemove={onRemove}>hero.css</Chip>);
    await press(screen.getByRole("button", { name: "Remove hero.css" }));
    expect(onRemove).toHaveBeenCalledOnce();
    rerender(<Chip>hero.css</Chip>);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows what comes before and after the name, in its tone", () => {
    render(
      <Chip tone="warn" leading={<i data-testid="lead" />} meta={<span className="meta">2 KB</span>}>
        .env
      </Chip>,
    );
    const chip = screen.getByText(".env").closest(".w-chip");
    expect(chip).toHaveClass("warn", "lead");
    expect(screen.getByTestId("lead")).toBeInTheDocument();
    expect(chip).toHaveTextContent(".env2 KB");
  });

  it("offers something to add as a quiet button with a plus", async () => {
    const onClick = vi.fn();
    render(
      <Chip variant="offer" label="Add hero.css as context" onClick={onClick}>
        hero.css
      </Chip>,
    );
    const offer = screen.getByRole("button", { name: "Add hero.css as context" });
    expect(offer).toHaveClass("w-chip", "offer");
    expect(offer.querySelector("svg")).not.toBeNull();
    await press(offer);
    expect(onClick).toHaveBeenCalledOnce();
  });
});
