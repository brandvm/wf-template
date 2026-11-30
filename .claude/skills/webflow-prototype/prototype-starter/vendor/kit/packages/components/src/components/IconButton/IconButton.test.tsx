import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { IconButton } from "./IconButton";

describe("IconButton", () => {
  it("is named by its label", () => {
    render(<IconButton icon="refresh" label="Reload" />);
    expect(screen.getByRole("button", { name: "Reload" })).toHaveAttribute("title", "Reload");
  });

  it("announces its state when it is a toggle", () => {
    render(<IconButton icon="frame" label="Compare with Figma" pressed />);
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "true");
  });

  it("has no pressed state when it is a plain action", () => {
    render(<IconButton icon="refresh" label="Reload" />);
    expect(screen.getByRole("button")).not.toHaveAttribute("aria-pressed");
  });

  it("comes in a 20 px row-action size, hidden until its row is hovered, and still takes a real press", async () => {
    const onClick = vi.fn();
    render(
      <div>
        <IconButton icon="close" label="Close a.css" size="xs" reveal="hover" onClick={onClick} />
      </div>,
    );
    const button = screen.getByRole("button", { name: "Close a.css" });
    expect(button).toHaveClass("w-ib", "xs", "reveal");
    expect(button).not.toHaveClass("shown");
    await userEvent.setup().pointer([
      { keys: "[MouseLeft>]", target: button },
      { keys: "[/MouseLeft]", target: button },
    ]);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("shows anyway on the selected row, and swaps an idle mark for its icon", () => {
    const { rerender } = render(<IconButton icon="close" label="Close" size="xs" reveal="hover" shown />);
    expect(screen.getByRole("button")).toHaveClass("shown");
    rerender(
      <IconButton icon="close" label="Close" size="xs" reveal="hover" idle={<i data-testid="dot" />} />,
    );
    expect(screen.getByRole("button")).toHaveClass("has-idle");
    expect(screen.getByTestId("dot").parentElement).toHaveClass("idle");
    expect(screen.getByTestId("dot").parentElement).toHaveAttribute("aria-hidden", "true");
  });

  it("draws no idle mark without reveal", () => {
    render(<IconButton icon="close" label="Close" idle={<i data-testid="dot" />} />);
    expect(screen.queryByTestId("dot")).not.toBeInTheDocument();
  });
});
