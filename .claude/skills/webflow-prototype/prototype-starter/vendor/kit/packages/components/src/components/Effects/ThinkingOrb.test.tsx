import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThinkingOrb } from "./ThinkingOrb";
import { orbFrame } from "./orb";

// jsdom has no canvas: a stand-in 2D context that records the dots drawn.
function stubCanvas() {
  const ctx = {
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    fillStyle: "",
    globalAlpha: 1,
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  );
  return ctx;
}

// Frames run only when the test says so.
let frames: FrameRequestCallback[] = [];
beforeEach(() => {
  frames = [];
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((run) => frames.push(run));
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());
const nextFrame = () => frames.shift()?.(performance.now() + 16);

describe("ThinkingOrb", () => {
  it("is an image named after what the assistant is doing", () => {
    stubCanvas();
    const { rerender } = render(<ThinkingOrb />);
    expect(screen.getByRole("img", { name: "Thinking" })).toHaveAttribute("data-state", "thinking");
    rerender(<ThinkingOrb state="searching" />);
    expect(screen.getByRole("img", { name: "Searching" })).toHaveAttribute("data-state", "searching");
    rerender(<ThinkingOrb state="listening" label="Listening to you" />);
    expect(screen.getByRole("img", { name: "Listening to you" })).toHaveAttribute("data-state", "listening");
  });

  it("draws at the screen's pixel ratio, within 16 to 64 px", () => {
    const ctx = stubCanvas();
    vi.spyOn(window, "devicePixelRatio", "get").mockReturnValue(2);
    const { rerender } = render(<ThinkingOrb size={20} />);
    const canvas = screen.getByRole("img") as HTMLCanvasElement;
    expect(canvas.width).toBe(40);
    expect(canvas.style.width).toBe("20px");
    expect(ctx.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
    rerender(<ThinkingOrb size={200} />);
    expect(canvas.style.width).toBe("64px");
    expect(canvas.width).toBe(128);
  });

  it("animates frame by frame, and stops when paused", () => {
    const ctx = stubCanvas();
    const { rerender } = render(<ThinkingOrb state="working" />);
    expect(frames).toHaveLength(1);
    const drawn = ctx.arc.mock.calls.length;
    nextFrame();
    expect(ctx.arc.mock.calls.length).toBeGreaterThan(drawn);
    expect(frames).toHaveLength(1);

    rerender(<ThinkingOrb state="working" paused />);
    expect(window.cancelAnimationFrame).toHaveBeenCalled();
    frames = [];
    const held = ctx.arc.mock.calls.length;
    rerender(<ThinkingOrb state="working" paused />);
    expect(frames).toHaveLength(0);
    expect(ctx.arc.mock.calls.length).toBe(held);

    rerender(<ThinkingOrb state="working" />);
    expect(frames).toHaveLength(1);
  });

  it("stands still with reduced motion", () => {
    stubCanvas();
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
    try {
      render(<ThinkingOrb />);
      expect(frames).toHaveLength(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("draws each state as dots inside its circle, with more detail when larger", () => {
    for (const state of ["thinking", "searching", "working", "listening"] as const) {
      const small = orbFrame(state, 16, 2);
      const large = orbFrame(state, 64, 2);
      expect(large.length).toBeGreaterThan(small.length);
      for (const dot of large) expect(Math.hypot(dot.x, dot.y)).toBeLessThanOrEqual(1.01);
      // Back to front, so nearer dots paint over farther ones.
      expect(large.every((d, i) => i === 0 || (large[i - 1]?.z ?? -2) <= d.z)).toBe(true);
    }
  });
});
