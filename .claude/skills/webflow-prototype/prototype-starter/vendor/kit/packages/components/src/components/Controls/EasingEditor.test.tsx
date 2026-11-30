import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { EasingEditor } from "./EasingEditor";
import { bezierAt, formatBezier, parseEasing, sameBezier } from "./easing";

describe("easing maths", () => {
  it("reads cubic-bezier() and the keywords", () => {
    expect(parseEasing("cubic-bezier(.64, .05, 0, 1)")).toEqual([0.64, 0.05, 0, 1]);
    expect(parseEasing(" CUBIC-BEZIER(0.1,-0.5,0.9,1.5) ")).toEqual([0.1, -0.5, 0.9, 1.5]);
    expect(parseEasing("ease-in-out")).toEqual([0.42, 0, 0.58, 1]);
    expect(parseEasing("linear")).toEqual([0, 0, 1, 1]);
  });

  it("refuses x values outside 0–1 and anything malformed", () => {
    for (const bad of [
      "cubic-bezier(1.2, 0, 0, 1)",
      "cubic-bezier(-0.1, 0, 0, 1)",
      "cubic-bezier(0, 0, 1)",
      "cubic-bezier(a, 0, 0, 1)",
      "steps(4)",
      "",
    ])
      expect(parseEasing(bad)).toBeNull();
  });

  it("writes and compares curves", () => {
    expect(formatBezier([0.64, 0.05, 0, 1])).toBe("cubic-bezier(0.64, 0.05, 0, 1)");
    expect(formatBezier([1 / 3, -0, 2 / 3, 1])).toBe("cubic-bezier(0.333, 0, 0.667, 1)");
    expect(sameBezier([0.25, 0.1, 0.25, 1], [0.2501, 0.1, 0.25, 1])).toBe(true);
    expect(sameBezier([0.25, 0.1, 0.25, 1], [0.26, 0.1, 0.25, 1])).toBe(false);
  });

  it("gives the progress at a point in time, as a browser would", () => {
    expect(bezierAt([0, 0, 1, 1], 0.3)).toBeCloseTo(0.3, 6);
    expect(bezierAt([0.42, 0, 0.58, 1], 0.5)).toBeCloseTo(0.5, 6);
    // Known values for CSS "ease".
    expect(bezierAt([0.25, 0.1, 0.25, 1], 0.25)).toBeCloseTo(0.4085, 3);
    expect(bezierAt([0.25, 0.1, 0.25, 1], 0.5)).toBeCloseTo(0.8024, 3);
    expect(bezierAt([0.64, 0.05, 0, 1], 0)).toBe(0);
    expect(bezierAt([0.64, 0.05, 0, 1], 1)).toBe(1);
    // A flat start (x1 = 1, x2 = 1) still converges.
    expect(bezierAt([1, 0, 1, 1], 0.999)).toBeGreaterThan(0.5);
    // Overshoot goes past 1.
    expect(Math.max(...[0.5, 0.6, 0.7, 0.8].map((x) => bezierAt([0.3, 1.6, 0.6, 1.4], x)))).toBeGreaterThan(
      1,
    );
  });
});

describe("EasingEditor", () => {
  it("moves a handle with the arrow keys, by 0.01 and 0.1 with Shift", async () => {
    const onValueChange = vi.fn();
    render(<EasingEditor defaultValue="ease" onValueChange={onValueChange} />);
    const start = screen.getByRole("slider", { name: "Start handle" });
    expect(start).toHaveAttribute("aria-valuetext", "x 0.25, y 0.1");
    start.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenLastCalledWith("cubic-bezier(0.26, 0.1, 0.25, 1)");
    await userEvent.keyboard("{Shift>}{ArrowUp}{/Shift}");
    expect(onValueChange).toHaveBeenLastCalledWith("cubic-bezier(0.26, 0.2, 0.25, 1)");
    const end = screen.getByRole("slider", { name: "End handle" });
    end.focus();
    await userEvent.keyboard("{Shift>}" + "{ArrowRight}".repeat(12) + "{/Shift}");
    // x stays within 0–1.
    expect(onValueChange).toHaveBeenLastCalledWith("cubic-bezier(0.26, 0.2, 1, 1)");
  });

  it("drags a handle inside the square, letting y overshoot", () => {
    const onValueChange = vi.fn();
    const { container } = render(<EasingEditor defaultValue="linear" onValueChange={onValueChange} />);
    const box = container.querySelector(".w-ez-box") as HTMLElement;
    box.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200 }) as DOMRect;
    const handle = screen.getByRole("slider", { name: "Start handle" });
    handle.setPointerCapture = () => {};
    handle.hasPointerCapture = () => true;
    fireEvent.pointerDown(handle, { button: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 60, clientY: -40, pointerId: 1 });
    expect(onValueChange).toHaveBeenLastCalledWith("cubic-bezier(0.3, 1.2, 1, 1)");
    fireEvent.pointerMove(handle, { clientX: 500, clientY: 900, pointerId: 1 });
    expect(onValueChange).toHaveBeenLastCalledWith("cubic-bezier(1, -1, 1, 1)");
  });

  it("takes typed numbers and marks the preset that matches", async () => {
    const onValueChange = vi.fn();
    render(<EasingEditor defaultValue="ease-in" onValueChange={onValueChange} />);
    expect(screen.getByRole("button", { name: "Ease in" })).toHaveAttribute("aria-pressed", "true");
    const x2 = screen.getByRole("spinbutton", { name: "End handle x" });
    await userEvent.clear(x2);
    await userEvent.type(x2, "0.58{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("cubic-bezier(0.42, 0, 0.58, 1)");
    expect(screen.getByRole("button", { name: "Ease in-out" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Ease in" })).toHaveAttribute("aria-pressed", "false");
  });

  it("offers Weftly's own curve and the CSS keywords as presets", async () => {
    const onValueChange = vi.fn();
    render(<EasingEditor defaultValue="linear" onValueChange={onValueChange} />);
    expect(screen.getAllByRole("button", { pressed: false }).map((b) => b.textContent)).toEqual([
      "Weftly",
      "Ease",
      "Ease in",
      "Ease out",
      "Ease in-out",
    ]);
    await userEvent.click(screen.getByRole("button", { name: "Weftly" }));
    expect(onValueChange).toHaveBeenLastCalledWith("cubic-bezier(0.64, 0.05, 0, 1)");
    expect(screen.getByRole("status")).toHaveTextContent("cubic-bezier(0.64, 0.05, 0, 1)");
  });

  it("plays the dot along the track with the curve", async () => {
    const animate = vi.fn();
    const { container } = render(<EasingEditor defaultValue="ease-out" duration={500} />);
    (container.querySelector(".w-ez-runner") as HTMLElement).animate = animate;
    await userEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(animate).toHaveBeenCalledWith(
      [{ transform: "translateX(0)" }, { transform: "translateX(100%)" }],
      expect.objectContaining({ duration: 500, easing: "cubic-bezier(0, 0, 0.58, 1)" }),
    );
  });

  it("follows a controlled value", async () => {
    function Controlled() {
      const [v, setV] = useState("ease");
      return <EasingEditor value={v} onValueChange={setV} />;
    }
    render(<Controlled />);
    await userEvent.click(screen.getByRole("button", { name: "Linear" }));
    expect(screen.getByRole("slider", { name: "End handle" })).toHaveAttribute("aria-valuetext", "x 1, y 1");
  });
});
