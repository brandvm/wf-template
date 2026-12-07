import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Switch } from "./Switch";

describe("Switch", () => {
  it("is a switch named by its label", () => {
    render(<Switch label="Push on save" />);
    expect(screen.getByRole("switch", { name: "Push on save" })).toHaveAttribute("aria-checked", "false");
  });

  it("flips on click and on Space when it manages itself", async () => {
    const onCheckedChange = vi.fn();
    render(<Switch label="Push on save" onCheckedChange={onCheckedChange} />);
    const sw = screen.getByRole("switch");
    await userEvent.click(sw);
    expect(sw).toHaveAttribute("aria-checked", "true");
    await userEvent.keyboard(" ");
    expect(sw).toHaveAttribute("aria-checked", "false");
    expect(onCheckedChange.mock.calls).toEqual([[true], [false]]);
  });

  it("stays where the parent puts it when controlled", async () => {
    const onCheckedChange = vi.fn();
    render(<Switch label="Push on save" checked onCheckedChange={onCheckedChange} />);
    await userEvent.click(screen.getByRole("switch"));
    expect(onCheckedChange).toHaveBeenCalledWith(false);
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
  });

  it("does nothing when disabled", async () => {
    const onCheckedChange = vi.fn();
    render(<Switch label="Push on save" disabled onCheckedChange={onCheckedChange} />);
    await userEvent.click(screen.getByRole("switch"));
    expect(onCheckedChange).not.toHaveBeenCalled();
  });
});
