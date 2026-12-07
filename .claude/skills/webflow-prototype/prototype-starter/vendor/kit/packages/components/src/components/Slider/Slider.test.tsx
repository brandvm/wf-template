import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Slider } from "./Slider";

describe("Slider", () => {
  it("is a slider named after both ends", () => {
    render(<Slider left="Staging" right="Figma" defaultValue={50} />);
    expect(screen.getByRole("slider", { name: "Figma over Staging" })).toHaveAttribute("aria-valuenow", "50");
  });

  it("moves one step with arrows, ten with Shift, and stays within 0 to 100", async () => {
    const onValueChange = vi.fn();
    render(<Slider defaultValue={95} onValueChange={onValueChange} />);
    screen.getByRole("slider").focus();
    await userEvent.keyboard("{ArrowRight}{Shift>}{ArrowRight}{/Shift}{Home}{ArrowLeft}");
    expect(onValueChange.mock.calls.map(([v]) => v)).toEqual([96, 100, 0, 0]);
  });
});
