import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Avatar } from "./Avatar";

describe("Avatar", () => {
  it("shows the name's initial without a picture", () => {
    const { container } = render(<Avatar name="sam" />);
    expect(container.querySelector(".w-av")).toHaveTextContent("S");
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("shows the picture named by its alt text once it loads, and drops the initial", () => {
    const { container } = render(<Avatar name="Sam" src="https://example.com/sam.png" alt="Sam's picture" />);
    const img = screen.getByRole("img", { name: "Sam's picture" });
    // While it loads the initial stands in, hidden from screen readers since the picture names the avatar.
    expect(img).toHaveClass("loading");
    expect(container.querySelector(".tx")).toHaveAttribute("aria-hidden", "true");
    fireEvent.load(img);
    expect(img).not.toHaveClass("loading");
    expect(container.querySelector(".tx")).toBeNull();
  });

  it("names the picture after the person when no alt is given", () => {
    render(<Avatar name="Sam" src="https://example.com/sam.png" />);
    expect(screen.getByRole("img", { name: "Sam" })).toBeInTheDocument();
  });

  it("falls back to the initial when the picture fails to load", () => {
    const { container } = render(<Avatar name="Sam" src="https://example.com/missing.png" />);
    fireEvent.error(screen.getByRole("img"));
    expect(screen.queryByRole("img")).toBeNull();
    expect(container.querySelector(".tx")).toHaveTextContent("S");
    expect(container.querySelector(".tx")).not.toHaveAttribute("aria-hidden");
  });

  it("tries again when given a new picture after one failed", () => {
    const { rerender } = render(<Avatar name="Sam" src="https://example.com/missing.png" />);
    fireEvent.error(screen.getByRole("img"));
    rerender(<Avatar name="Sam" src="https://example.com/sam.png" />);
    expect(screen.getByRole("img", { name: "Sam" })).toHaveAttribute("src", "https://example.com/sam.png");
  });
});
