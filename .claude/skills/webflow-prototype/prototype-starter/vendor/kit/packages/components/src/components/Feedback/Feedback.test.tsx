import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProgressBar } from "./Feedback";

describe("ProgressBar", () => {
  it("is a progressbar named by its label, with its range and value", () => {
    render(<ProgressBar label="Setup" value={40} />);
    const bar = screen.getByRole("progressbar", { name: "Setup" });
    expect(bar).toHaveAttribute("aria-valuemin", "0");
    expect(bar).toHaveAttribute("aria-valuemax", "100");
    expect(bar).toHaveAttribute("aria-valuenow", "40");
    expect(bar.querySelector("i")).toHaveStyle({ width: "40%" });
  });

  it("keeps its value between 0 and 100", () => {
    render(<ProgressBar label="Setup" value={-5} />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  it("without a value it sweeps, and has no aria-valuenow", () => {
    render(<ProgressBar label="Cloning" />);
    const bar = screen.getByRole("progressbar", { name: "Cloning" });
    expect(bar).toHaveClass("indet");
    expect(bar).not.toHaveAttribute("aria-valuenow");
    expect(bar).toHaveAttribute("aria-valuetext", "Working");
  });

  it("treats null as not known yet, then fills once a value comes", () => {
    const { rerender } = render(<ProgressBar label="Upload" value={null} />);
    expect(screen.getByRole("progressbar")).not.toHaveAttribute("aria-valuenow");
    rerender(<ProgressBar label="Upload" value={10} tone="ok" />);
    const bar = screen.getByRole("progressbar");
    expect(bar).not.toHaveClass("indet");
    expect(bar).toHaveClass("ok");
    expect(bar).toHaveAttribute("aria-valuenow", "10");
  });
});
