import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Separator } from "./Separator";

describe("Separator", () => {
  it("is a horizontal separator by default", () => {
    render(<Separator />);
    const sep = screen.getByRole("separator");
    expect(sep).toHaveAttribute("aria-orientation", "horizontal");
    expect(sep).toHaveClass("w-separator");
    expect(sep).not.toHaveClass("v");
  });

  it("can stand up and down, between controls in a row", () => {
    render(<Separator orientation="vertical" />);
    const sep = screen.getByRole("separator");
    expect(sep).toHaveAttribute("aria-orientation", "vertical");
    expect(sep).toHaveClass("w-separator", "v");
  });

  it("is hidden from screen readers when decorative", () => {
    const { container } = render(<Separator decorative orientation="vertical" />);
    expect(screen.queryByRole("separator")).toBeNull();
    const sep = container.firstElementChild;
    expect(sep).toHaveAttribute("role", "none");
    expect(sep).not.toHaveAttribute("aria-orientation");
  });

  it("takes a class and style for its placement", () => {
    render(<Separator className="gap" style={{ margin: "4px 0" }} />);
    expect(screen.getByRole("separator")).toHaveClass("w-separator", "gap");
    expect(screen.getByRole("separator")).toHaveStyle({ margin: "4px 0" });
  });
});
