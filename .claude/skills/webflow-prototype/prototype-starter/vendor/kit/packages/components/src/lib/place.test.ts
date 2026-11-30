import { POP_GAP, placeUnder } from "./place";

const view = { width: 1440, height: 900 };
const size = { width: 200, height: 100 };

describe("placeUnder (LAYOUT §11, popovers)", () => {
  it("opens 4 below a trigger, on its left edge in the window's left half", () => {
    expect(placeUnder({ left: 100, right: 140, top: 6, bottom: 34 }, size, "auto", view)).toEqual({
      left: 100,
      top: 34 + POP_GAP,
      below: true,
    });
  });

  it("lines up the right edges for a trigger in the right half, unless told otherwise", () => {
    const r = { left: 1300, right: 1330, top: 6, bottom: 34 };
    expect(placeUnder(r, size, "auto", view).left).toBe(1130);
    expect(placeUnder(r, size, "start", view).left).toBe(1232);
  });

  it("opens above when there's no room below, and never past the window's edges", () => {
    const at = placeUnder({ left: 4, right: 30, top: 850, bottom: 870 }, size, "auto", view);
    expect(at).toEqual({ left: 8, top: 850 - 100 - POP_GAP, below: false });
  });
});
