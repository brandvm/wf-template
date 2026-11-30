import { describe, expect, it } from "vitest";
import { flarePath, tabShape } from "./tabShape";

// The title bar's numbers: a 28 px tab centred in 38 px starts 5 down, so its shape is 33 tall; radius and flare 8.
const BAR = { height: 33, radius: 8, flare: 8 };

describe("tabShape", () => {
  it("draws convex top corners and a full flare each side where the panel runs on", () => {
    const s = tabShape({ ...BAR, width: 120 });
    expect(s.left).toEqual({ edge: "flare", flare: 8, corner: 0 });
    expect(s.right).toEqual({ edge: "flare", flare: 8, corner: 0 });
    expect(s.extent).toEqual({ left: 8, right: 8, below: 0 });
    expect(s.path).toBe(
      "M-8 33A8 8 0 0 0 0 25L0 8A8 8 0 0 1 8 0L112 0A8 8 0 0 1 120 8L120 25A8 8 0 0 0 128 33L-8 33Z",
    );
  });

  it("keeps the whole shape at the 96 px minimum width", () => {
    const s = tabShape({ ...BAR, width: 96 });
    expect(s.radius).toBe(8);
    expect(s.left.flare).toBe(8);
    expect(s.right.flare).toBe(8);
    // A straight top 80 px long between the corners.
    expect(s.path).toContain("L88 0A8 8 0 0 1 96 8");
  });

  it("clamps the corners to half the width and the flares to the height left after them", () => {
    const narrow = tabShape({ ...BAR, width: 10 });
    expect(narrow.radius).toBe(5);
    const short = tabShape({ width: 120, height: 12, radius: 8, flare: 8 });
    expect(short.radius).toBe(8);
    expect(short.left.flare).toBe(4);
    expect(short.path).toContain("M-4 12A4 4 0 0 0 0 8A8 8 0 0 1 8 0");
    const none = tabShape({ width: 0, height: 0, radius: 8, flare: 8 });
    expect(none.radius).toBe(0);
    expect(none.left.flare).toBe(0);
  });

  it("joins the flare and the panel's corner in an S when the gap is exactly both", () => {
    const s = tabShape({ ...BAR, width: 120, leftGap: 16, panelRadius: 8 });
    // A whole flare: the panel draws its own corner, and they meet with no straight run between.
    expect(s.left).toEqual({ edge: "flare", flare: 8, corner: 0 });
    expect(s.extent.left).toBe(8);
  });

  it("shares a smaller gap between the flare and the panel's corner, so it stays an S", () => {
    const s = tabShape({ ...BAR, width: 120, leftGap: 8, panelRadius: 8 });
    expect(s.left).toEqual({ edge: "s-curve", flare: 4, corner: 4 });
    // Out to the panel's edge, 8 to the left, and down past the panel's top edge to fill its rounded corner.
    expect(s.extent).toEqual({ left: 8, right: 8, below: 8 });
    expect(s.path.startsWith("M-8 41L-8 37A4 4 0 0 1 -4 33A4 4 0 0 0 0 29L0 8")).toBe(true);
    // In proportion to their sizes: a 16 flare and a 16 corner share 13 as 6.5 and 6.5; 8 and 16 share 12 as 4 and 8.
    expect(tabShape({ ...BAR, flare: 16, width: 120, leftGap: 13, panelRadius: 16 }).left).toEqual({
      edge: "s-curve",
      flare: 6.5,
      corner: 6.5,
    });
    expect(tabShape({ ...BAR, width: 120, leftGap: 12, panelRadius: 16 }).left).toEqual({
      edge: "s-curve",
      flare: 4,
      corner: 8,
    });
  });

  it("shrinks the S smoothly as the gap closes, never squeezing the flare alone", () => {
    let last = Infinity;
    for (let gap = 16; gap >= 1; gap -= 0.5) {
      const { left } = tabShape({ ...BAR, width: 120, leftGap: gap, panelRadius: 8 });
      // A whole flare while both fit; below that, the flare and the corner share the gap equally (both are 8).
      if (gap >= 16) expect(left).toEqual({ edge: "flare", flare: 8, corner: 0 });
      else {
        expect(left.edge).toBe("s-curve");
        expect(left.flare + left.corner).toBeCloseTo(gap);
        expect(left.flare).toBeCloseTo(left.corner);
      }
      expect(left.flare).toBeLessThanOrEqual(last);
      last = left.flare;
    }
  });

  it("runs a flush side straight down into the panel's side, its top corner the panel's corner", () => {
    const s = tabShape({ ...BAR, width: 120, leftGap: 0, panelRadius: 12 });
    expect(s.left).toEqual({ edge: "flush", flare: 0, corner: 0 });
    // Straight from below the panel's top edge (covering its rounded corner) up to the tab's top corner.
    expect(s.path.startsWith("M0 45L0 8A8 8 0 0 1 8 0")).toBe(true);
    expect(s.extent).toEqual({ left: 0, right: 8, below: 12 });
    // Under half a pixel is still flush.
    expect(tabShape({ ...BAR, width: 120, leftGap: 0.4 }).left.edge).toBe("flush");
  });

  it("treats the right edge as the mirror of the left", () => {
    const width = 120;
    for (const gap of [0, 6, 16, Infinity]) {
      const l = tabShape({ ...BAR, width, leftGap: gap, panelRadius: 8 });
      const r = tabShape({ ...BAR, width, rightGap: gap, panelRadius: 8 });
      expect(r.right).toEqual(l.left);
      expect(r.extent.right).toBe(l.extent.left);
      expect(r.extent.below).toBe(l.extent.below);
    }
    const both = tabShape({ ...BAR, width, leftGap: 0, rightGap: 0, panelRadius: 8 });
    expect(both.path).toBe("M0 41L0 8A8 8 0 0 1 8 0L112 0A8 8 0 0 1 120 8L120 41L0 41Z");
  });
});

describe("flarePath", () => {
  it("draws one flare with a pixel of overlap under the tab, and nothing for no flare", () => {
    expect(flarePath(8)).toBe("M0 8A8 8 0 0 0 8 0H9V8Z");
    expect(flarePath(8, 0)).toBe("M0 8A8 8 0 0 0 8 0H8V8Z");
    expect(flarePath(0)).toBe("");
  });
});
