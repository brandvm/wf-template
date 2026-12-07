import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./Button";

describe("Button", () => {
  it("keeps the widest of the labels it takes turns showing, reading only its own", () => {
    render(<Button sizes={["Share", "Pushing…", "Push 99+"]}>Push 3</Button>);
    const button = screen.getByRole("button", { name: "Push 3" });
    expect(
      [...button.querySelectorAll<HTMLElement>(".w-btn-size > .ghost > [data-l]")].map((g) => g.dataset.l),
    ).toEqual(["Share", "Pushing…", "Push 99+"]);
    expect(button.querySelector(".w-btn-size > .cur")).toHaveTextContent("Push 3");
  });

  it("is a button named by its label", () => {
    render(<Button>Share</Button>);
    expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
  });

  it("does not submit a form unless asked to", () => {
    render(<Button>Share</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("type", "button");
  });

  it("calls onClick when pressed with the pointer or the keyboard", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Copy</Button>);
    await userEvent.click(screen.getByRole("button"));
    screen.getByRole("button").focus();
    await userEvent.keyboard("{Enter}");
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("ignores clicks while loading but stays focusable", async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Checking
      </Button>,
    );
    const button = screen.getByRole("button");
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).not.toBeDisabled();
  });

  it("applies the variant and size classes", () => {
    render(
      <Button variant="primary" size="lg">
        Set up head code
      </Button>,
    );
    expect(screen.getByRole("button")).toHaveClass("w-btn", "primary", "lg");
  });

  it("shows its icon alone when told to, keeping its name for screen readers and the tooltip", () => {
    render(
      <Button variant="primary" size="sm" icon="link" iconOnly>
        Share
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Share" });
    expect(button).toHaveClass("icon");
    expect(button).toHaveAttribute("title", "Share");
    expect(button.querySelector(".sr")).toHaveTextContent("Share");
  });

  it("sits its label at the start and takes the full width when asked, and still takes a real press", async () => {
    const onClick = vi.fn();
    render(
      <Button align="start" block icon="chevron-left" onClick={onClick}>
        Back
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Back" });
    expect(button).toHaveClass("w-btn", "start", "block");
    await userEvent.setup().pointer([
      { keys: "[MouseLeft>]", target: button },
      { keys: "[/MouseLeft]", target: button },
    ]);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("is centred and as wide as its label by default", () => {
    render(<Button>Share</Button>);
    expect(screen.getByRole("button")).not.toHaveClass("start");
    expect(screen.getByRole("button")).not.toHaveClass("block");
  });
});
