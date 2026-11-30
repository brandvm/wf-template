import { describe, expect, it } from "vitest";
import {
  composite,
  contrastRatio,
  detectFormat,
  formatColor,
  formatHex,
  hslToRgb,
  hsvToRgb,
  mixOklch,
  oklchToRgb,
  formatP3,
  p3InSrgb,
  p3ToSrgb,
  p3ToSrgbUnclipped,
  parseP3,
  srgbToP3,
  parseColor,
  parseHex,
  relativeLuminance,
  rgbToHsl,
  rgbToHsv,
  rgbToOklch,
  wcagLevel,
  type Rgba,
} from "./color";

const rgb = (r: number, g: number, b: number, a = 1): Rgba => ({ r, g, b, a });
/** Rounds every channel, so conversions can be compared without float noise. */
const round = (c: Rgba | null) =>
  c && { r: Math.round(c.r), g: Math.round(c.g), b: Math.round(c.b), a: +c.a.toFixed(3) };

describe("hex", () => {
  it("reads 3, 4, 6 and 8 digits, with or without the #", () => {
    expect(parseHex("#abc")).toEqual(rgb(170, 187, 204));
    expect(parseHex("abcd")).toEqual(rgb(170, 187, 204, 221 / 255));
    expect(parseHex("#007AFF")).toEqual(rgb(0, 122, 255));
    expect(parseHex("#007aff80")).toEqual(rgb(0, 122, 255, 128 / 255));
  });

  it("refuses other lengths and non-hex digits", () => {
    for (const bad of ["", "#", "#ab", "#abcde", "#abcdefg", "#gggggg", "#1234567"])
      expect(parseHex(bad)).toBeNull();
  });

  it("writes upper case, adding the alpha byte only when see-through", () => {
    expect(formatHex(rgb(0, 122, 255))).toBe("#007AFF");
    expect(formatHex(rgb(0, 122, 255, 0.5))).toBe("#007AFF80");
    expect(formatHex(rgb(-20, 300, 254.6))).toBe("#00FFFF");
  });
});

describe("conversions", () => {
  it("goes to HSL and back", () => {
    expect(rgbToHsl(rgb(255, 0, 0))).toEqual({ h: 0, s: 100, l: 50, a: 1 });
    const blue = rgbToHsl(rgb(0, 122, 255));
    expect(Math.round(blue.h)).toBe(211);
    expect(round(hslToRgb(blue))).toEqual(rgb(0, 122, 255));
    expect(rgbToHsl(rgb(128, 128, 128)).s).toBe(0);
    expect(round(hslToRgb({ h: 120, s: 100, l: 25, a: 1 }))).toEqual(rgb(0, 128, 0));
  });

  it("goes to HSV and back, keeping the hue for greys", () => {
    expect(rgbToHsv(rgb(255, 255, 255), 200)).toEqual({ h: 200, s: 0, v: 100, a: 1 });
    expect(rgbToHsv(rgb(0, 0, 0), 42).h).toBe(42);
    for (const c of [rgb(0, 122, 255), rgb(12, 200, 7), rgb(250, 10, 128), rgb(77, 77, 78)])
      expect(round(hsvToRgb(rgbToHsv(c)))).toEqual(c);
    expect(round(hsvToRgb({ h: 360, s: 100, v: 100, a: 1 }))).toEqual(rgb(255, 0, 0));
  });

  it("goes to OKLCH and back", () => {
    const white = rgbToOklch(rgb(255, 255, 255));
    expect(white.l).toBeCloseTo(1, 4);
    expect(white.c).toBe(0);
    expect(rgbToOklch(rgb(0, 0, 0)).l).toBeCloseTo(0, 6);
    const red = rgbToOklch(rgb(255, 0, 0));
    expect(red.l).toBeCloseTo(0.628, 3);
    expect(red.c).toBeCloseTo(0.2577, 3);
    expect(red.h).toBeCloseTo(29.23, 1);
    for (const c of [rgb(0, 122, 255), rgb(12, 200, 7), rgb(250, 10, 128), rgb(77, 77, 78), rgb(0, 0, 0)])
      expect(round(oklchToRgb(rgbToOklch(c)))).toEqual(c);
  });

  it("clips colours outside sRGB instead of returning impossible channels", () => {
    const c = oklchToRgb({ l: 0.7, c: 0.4, h: 150, a: 1 });
    for (const ch of [c.r, c.g, c.b]) {
      expect(ch).toBeGreaterThanOrEqual(0);
      expect(ch).toBeLessThanOrEqual(255);
    }
  });
});

describe("parseColor", () => {
  it("reads rgb() and rgba() in comma and space syntax, with percentages", () => {
    expect(parseColor("rgb(0, 122, 255)")).toEqual(rgb(0, 122, 255));
    expect(parseColor("rgba(0,122,255,.5)")).toEqual(rgb(0, 122, 255, 0.5));
    expect(parseColor("rgb(0 122 255 / 50%)")).toEqual(rgb(0, 122, 255, 0.5));
    expect(parseColor("RGB(100% 0% 50%)")).toEqual(rgb(255, 0, 127.5));
    expect(parseColor("rgb(300 -5 0)")).toEqual(rgb(255, 0, 0));
  });

  it("reads hsl() and hsla(), with hue units", () => {
    expect(round(parseColor("hsl(211 100% 50%)"))).toEqual(rgb(0, 123, 255));
    expect(round(parseColor("hsla(0, 100%, 50%, 0.25)"))).toEqual(rgb(255, 0, 0, 0.25));
    expect(round(parseColor("hsl(0.5turn 100% 50%)"))).toEqual(rgb(0, 255, 255));
    expect(round(parseColor("hsl(120 100 25)"))).toEqual(rgb(0, 128, 0));
  });

  it("reads oklch() with a percentage or a fraction for lightness", () => {
    expect(round(parseColor("oklch(62.8% 0.2577 29.23)"))).toEqual(rgb(255, 0, 0));
    expect(round(parseColor("oklch(1 0 0)"))).toEqual(rgb(255, 255, 255));
    expect(round(parseColor("oklch(0% 0 0 / 50%)"))).toEqual(rgb(0, 0, 0, 0.5));
  });

  it("reads a few names, and refuses anything else", () => {
    expect(parseColor("transparent")).toEqual(rgb(0, 0, 0, 0));
    expect(parseColor(" White ")).toEqual(rgb(255, 255, 255));
    for (const bad of [
      "red",
      "rgb(1, 2)",
      "rgb(1 2 3 4 5)",
      "hsl(x 1% 1%)",
      "rgb(1 2 3 / 1 / 2)",
      "var(--a)",
      "",
    ])
      expect(parseColor(bad)).toBeNull();
  });

  it("tells the format", () => {
    expect(detectFormat("#fff")).toBe("hex");
    expect(detectFormat("rgba(0,0,0,1)")).toBe("rgb");
    expect(detectFormat("hsl(0 0% 0%)")).toBe("hsl");
    expect(detectFormat("oklch(0.5 0.1 20)")).toBe("oklch");
    expect(detectFormat("white")).toBe("hex");
    expect(detectFormat("nope")).toBeNull();
  });
});

describe("formatColor", () => {
  const blue = rgb(0, 122, 255);
  it("writes each format, with the alpha as a percentage", () => {
    expect(formatColor(blue, "hex")).toBe("#007AFF");
    expect(formatColor(blue, "rgb")).toBe("rgb(0 122 255)");
    expect(formatColor({ ...blue, a: 0.5 }, "rgb")).toBe("rgb(0 122 255 / 50%)");
    expect(formatColor(blue, "hsl")).toBe("hsl(211 100% 50%)");
    expect(formatColor(rgb(255, 0, 0), "oklch")).toBe("oklch(62.8% 0.258 29.2)");
    expect(formatColor(rgb(255, 255, 255, 0.2), "oklch")).toBe("oklch(100% 0 0 / 20%)");
  });

  it("reads back what it writes", () => {
    for (const f of ["hex", "rgb", "hsl", "oklch"] as const) {
      const again = parseColor(formatColor(blue, f));
      expect(again).not.toBeNull();
      expect(Math.abs((again as Rgba).b - 255)).toBeLessThan(2);
    }
  });
});

describe("contrast", () => {
  it("measures relative luminance", () => {
    expect(relativeLuminance(rgb(0, 0, 0))).toBe(0);
    expect(relativeLuminance(rgb(255, 255, 255))).toBeCloseTo(1, 6);
    expect(relativeLuminance(rgb(255, 0, 0))).toBeCloseTo(0.2126, 4);
  });

  it("gives the WCAG ratio either way round", () => {
    expect(contrastRatio(rgb(0, 0, 0), rgb(255, 255, 255))).toBeCloseTo(21, 6);
    expect(contrastRatio(rgb(255, 255, 255), rgb(0, 0, 0))).toBeCloseTo(21, 6);
    expect(contrastRatio(rgb(118, 118, 118), rgb(255, 255, 255))).toBeCloseTo(4.54, 2);
    expect(contrastRatio(rgb(9, 9, 9), rgb(9, 9, 9))).toBe(1);
  });

  it("lays a see-through foreground over the background first", () => {
    expect(composite(rgb(0, 0, 0, 0.5), rgb(255, 255, 255))).toEqual(rgb(127.5, 127.5, 127.5));
    expect(contrastRatio(rgb(0, 0, 0, 0), rgb(255, 255, 255))).toBe(1);
  });

  it("names the level", () => {
    expect(wcagLevel(21)).toBe("AAA");
    expect(wcagLevel(7)).toBe("AAA");
    expect(wcagLevel(6.99)).toBe("AA");
    expect(wcagLevel(4.5)).toBe("AA");
    expect(wcagLevel(3)).toBe("AA large");
    expect(wcagLevel(2.99)).toBe("Fails");
  });
});

describe("mixOklch", () => {
  it("returns the ends at 0 and 1, and something between in the middle", () => {
    const [a, b] = [rgb(255, 0, 0), rgb(0, 0, 255)];
    expect(round(mixOklch(a, b, 0))).toEqual(a);
    expect(round(mixOklch(a, b, 1))).toEqual(b);
    const mid = rgbToOklch(mixOklch(rgb(0, 0, 0), rgb(255, 255, 255), 0.5));
    expect(mid.l).toBeCloseTo(0.5, 3);
  });
});

describe("Display P3", () => {
  it("converts sRGB red with the matrices, not by relabelling", () => {
    const p3 = srgbToP3(rgb(255, 0, 0));
    expect(p3.r).toBeCloseTo(0.9175, 3);
    expect(p3.g).toBeCloseTo(0.2003, 3);
    expect(p3.b).toBeCloseTo(0.1386, 3);
    // White and black are the same in both.
    expect(srgbToP3(rgb(255, 255, 255))).toMatchObject({ r: expect.closeTo(1, 5), g: expect.closeTo(1, 5) });
    expect(srgbToP3(rgb(0, 0, 0))).toEqual({ r: 0, g: 0, b: 0, a: 1 });
  });

  it("goes sRGB to P3 and back within 1/255 on every channel", () => {
    const steps = [0, 1, 17, 64, 128, 200, 254, 255];
    for (const r of steps)
      for (const g of steps)
        for (const b of steps) {
          const back = p3ToSrgb(srgbToP3(rgb(r, g, b, 0.5)));
          expect(Math.abs(back.r - r)).toBeLessThanOrEqual(1);
          expect(Math.abs(back.g - g)).toBeLessThanOrEqual(1);
          expect(Math.abs(back.b - b)).toBeLessThanOrEqual(1);
          expect(back.a).toBe(0.5);
        }
  });

  it("flags P3 colours that sRGB can't show, and clips them", () => {
    const red = { r: 1, g: 0, b: 0, a: 1 };
    expect(p3InSrgb(red)).toBe(false);
    const raw = p3ToSrgbUnclipped(red);
    expect(raw.r).toBeGreaterThan(255);
    expect(raw.g).toBeLessThan(0);
    expect(round(p3ToSrgb(red))).toEqual(rgb(255, 0, 0));
    expect(p3InSrgb(srgbToP3(rgb(255, 0, 0)))).toBe(true);
    expect(p3InSrgb({ r: 1, g: 1, b: 1, a: 1 })).toBe(true);
    expect(p3InSrgb({ r: 0, g: 0, b: 0, a: 1 })).toBe(true);
    expect(p3InSrgb({ r: 0.2, g: 0.8, b: 0.3, a: 1 })).toBe(false);
  });

  it("reads and writes color(display-p3)", () => {
    expect(parseP3("color(display-p3 1 0.5 0)")).toEqual({ r: 1, g: 0.5, b: 0, a: 1 });
    expect(parseP3("COLOR(display-p3 100% 50% 0% / 25%)")).toEqual({ r: 1, g: 0.5, b: 0, a: 0.25 });
    expect(parseP3("color(display-p3 2 -1 0)")).toEqual({ r: 1, g: 0, b: 0, a: 1 });
    for (const bad of ["color(srgb 1 0 0)", "color(display-p3 1 0)", "color(display-p3 a b c)", "#fff"])
      expect(parseP3(bad)).toBeNull();
    expect(formatP3({ r: 0.91749, g: 0.2, b: 0.13862, a: 1 })).toBe("color(display-p3 0.9175 0.2 0.1386)");
    expect(formatP3({ r: 1, g: 0, b: 0, a: 0.5 })).toBe("color(display-p3 1 0 0 / 50%)");
  });

  it("is a format like the others", () => {
    expect(detectFormat("color(display-p3 1 0 0)")).toBe("p3");
    expect(round(parseColor("color(display-p3 1 0 0)"))).toEqual(rgb(255, 0, 0));
    expect(formatColor(rgb(255, 0, 0), "p3")).toBe("color(display-p3 0.9175 0.2003 0.1386)");
  });
});
