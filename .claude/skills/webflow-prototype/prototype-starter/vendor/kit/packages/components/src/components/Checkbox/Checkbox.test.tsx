import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Checkbox } from "./Checkbox";

describe("Checkbox", () => {
  it("is a checkbox named by its label", () => {
    render(<Checkbox label="Sections" defaultChecked />);
    expect(screen.getByRole("checkbox", { name: "Sections" })).toBeChecked();
  });

  it("ticks and unticks on click and on Space", async () => {
    const onCheckedChange = vi.fn();
    render(<Checkbox label="Sections" onCheckedChange={onCheckedChange} />);
    const box = screen.getByRole("checkbox");
    await userEvent.click(box);
    expect(box).toBeChecked();
    await userEvent.keyboard(" ");
    expect(box).not.toBeChecked();
    expect(onCheckedChange.mock.calls).toEqual([[true], [false]]);
  });

  it("shows a mixed state as aria-checked=mixed, with a dash", () => {
    render(<Checkbox label="All element types" checked="mixed" />);
    const box = screen.getByRole("checkbox", { name: "All element types" });
    expect(box).toBePartiallyChecked();
    expect(box).toHaveClass("mixed");
    expect(box.querySelector(".w-ic")).toBeInTheDocument();
  });

  it("turns ticked when a mixed box is clicked or pressed", async () => {
    const onCheckedChange = vi.fn();
    render(<Checkbox label="All" defaultChecked="mixed" onCheckedChange={onCheckedChange} />);
    const box = screen.getByRole("checkbox");
    await userEvent.click(box);
    expect(box).toBeChecked();
    expect(box.querySelector(".w-ic")).toBeNull();
    await userEvent.keyboard(" ");
    expect(box).not.toBeChecked();
    expect(onCheckedChange.mock.calls).toEqual([[true], [false]]);
  });

  it("stays as its parent says when controlled", async () => {
    const onCheckedChange = vi.fn();
    render(<Checkbox label="All" checked="mixed" onCheckedChange={onCheckedChange} />);
    await userEvent.click(screen.getByRole("checkbox"));
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole("checkbox")).toBePartiallyChecked();
  });
});
