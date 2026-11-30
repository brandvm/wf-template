import { describe, expect, it } from "vitest";
import {
  buildFluidClamp,
  cssVarName,
  evaluate,
  evaluateColor,
  preview,
  splitArgs,
  tokenize,
  varQueryAt,
  type EvalContext,
  type EvalResult,
} from "./evaluate";
import { formatHex } from "./color";

const VARS = [
  { name: "space/md", value: "24px", type: "size" },
  { name: "--gutter", value: "calc(var(--space-md) / 2)", type: "size" },
  { name: "ratio", value: "1.5", type: "number" },
  { name: "loop-a", value: "var(--loop-b)", type: "size" },
  { name: "loop-b", value: "var(--loop-a)", type: "size" },
  { name: "brand/blue", value: "#007AFF", type: "color" },
  { name: "ink", value: "#000000", type: "color" },
  { name: "alias", value: "var(--brand-blue)", type: "color" },
];
const ctx: EvalContext = { viewportWidth: 1440, rootSize: 16, variables: VARS };
const px = (text: string, c: Partial<EvalContext> = {}) => {
  const r = evaluate(text, { ...ctx, ...c });
  if (!r.ok) throw new Error(`${text}: ${r.reason}`);
  expect(r.kind).toBe("length");
  return r.value;
};
const reason = (text: string, c: Partial<EvalContext> = {}) => {
  const r: EvalResult = evaluate(text, { ...ctx, ...c });
  expect(r.ok).toBe(false);
  return r.ok ? "" : r.reason;
};

describe("tokenize", () => {
  it("splits a value into tokens that rebuild it exactly", () => {
    const text = 'clamp(1rem, 0.5rem + 2.5vw, var(--size-lg)) "a b" #fff -2px';
    const tokens = tokenize(text);
    expect(tokens.map((t) => t.text).join("")).toBe(text);
    const kinds = tokens.filter((t) => t.kind !== "space").map((t) => [t.kind, t.text]);
    expect(kinds).toEqual([
      ["func", "clamp"],
      ["paren", "("],
      ["number", "1rem"],
      ["comma", ","],
      ["number", "0.5rem"],
      ["op", "+"],
      ["number", "2.5vw"],
      ["comma", ","],
      ["func", "var"],
      ["paren", "("],
      ["var", "--size-lg"],
      ["paren", ")"],
      ["paren", ")"],
      ["string", '"a b"'],
      ["hex", "#fff"],
      ["op", "-"],
      ["number", "2px"],
    ]);
  });

  it("separates numbers from their units, including em and percentages", () => {
    const [a, , b, , c] = tokenize("2em 50% 1e2");
    expect([a?.value, a?.unit]).toEqual([2, "em"]);
    expect([b?.value, b?.unit]).toEqual([50, "%"]);
    expect([c?.value, c?.unit]).toEqual([100, ""]);
  });

  it("copes with an unclosed string and odd characters", () => {
    expect(tokenize("'open").map((t) => t.kind)).toEqual(["string"]);
    expect(tokenize("a;b").map((t) => t.kind)).toEqual(["ident", "other", "ident"]);
  });
});

describe("evaluate", () => {
  it("reads plain lengths in every unit", () => {
    expect(px("24px")).toBe(24);
    expect(px("1.5rem")).toBe(24);
    expect(px("2rem", { rootSize: 10 })).toBe(20);
    expect(px("2em", { emSize: 20 })).toBe(40);
    expect(px("10vw")).toBe(144);
    expect(px("10vw", { viewportWidth: 375 })).toBe(37.5);
    expect(px("50vh", { viewportHeight: 800 })).toBe(400);
    expect(px("50%", { percentOf: 300 })).toBe(150);
    expect(px("10vmin", { viewportWidth: 400, viewportHeight: 800 })).toBe(40);
  });

  it("works out calc() with precedence, brackets and signs", () => {
    expect(px("calc(100% - 2rem)", { percentOf: 400 })).toBe(368);
    expect(px("calc(1rem + 2px * 3)")).toBe(22);
    expect(px("calc((1rem + 2px) * 3)")).toBe(54);
    expect(px("calc(100vw / 4 - 10px)")).toBe(350);
    expect(px("calc(-1 * 8px)")).toBe(-8);
    expect(px("calc(2 * -4px)")).toBe(-8);
    expect(px("calc(1px + calc(2px + 3px))")).toBe(6);
  });

  it("works out clamp(), min() and max(), nested", () => {
    expect(px("clamp(1rem, 2.5vw, 2rem)")).toBe(32);
    expect(px("clamp(1rem, 2.5vw, 2rem)", { viewportWidth: 375 })).toBe(16);
    expect(px("clamp(1rem, 2.5vw, 2rem)", { viewportWidth: 1000 })).toBe(25);
    expect(px("min(50vw, 600px)")).toBe(600);
    expect(px("min(50vw, 600px)", { viewportWidth: 800 })).toBe(400);
    expect(px("max(1rem, 10px, 2vw)")).toBeCloseTo(28.8, 6);
    expect(px("clamp(10px, min(5vw, 40px), max(30px, 2rem))")).toBe(32);
  });

  it("reads var(), following variables that use other variables, and fallbacks", () => {
    expect(px("var(--space-md)")).toBe(24);
    expect(px("var(--gutter)")).toBe(12);
    expect(px("calc(var(--space-md) * var(--ratio))")).toBe(36);
    expect(px("var(--missing, 10px)")).toBe(10);
    expect(px("var(--space-md, nonsense-that-is-ignored)")).toBe(24);
    expect(reason("var(--missing)")).toBe("--missing isn't a variable here");
    expect(reason("var(--loop-a)")).toMatch(/refers to itself/);
  });

  it("returns plain numbers as numbers", () => {
    expect(evaluate("1.5", ctx)).toEqual({ ok: true, kind: "number", value: 1.5 });
    expect(evaluate("calc(3 / 2)", ctx)).toEqual({ ok: true, kind: "number", value: 1.5 });
    expect(evaluate("var(--ratio)", ctx)).toEqual({ ok: true, kind: "number", value: 1.5 });
  });

  it("says honestly what it can't preview", () => {
    expect(reason("")).toBe("It's empty");
    expect(reason("auto")).toBe("Can't preview “auto”");
    expect(reason("50%")).toBe("Needs to know what 100% is");
    expect(reason("10deg")).toBe("Can't preview deg");
    expect(reason("calc(1px + 2)")).toBe("Adds a length to a plain number");
    expect(reason("calc(2px * 3px)")).toBe("Multiplies two lengths");
    expect(reason("calc(10px / 2px)")).toBe("Divides by a length");
    expect(reason("calc(10px / 0)")).toBe("Divides by zero");
    expect(reason("min(1px, 2)")).toBe("Mixes lengths and plain numbers in min()");
    expect(reason("clamp(1px, 2px)")).toBe("clamp() takes three values");
    expect(reason("calc(1px, 2px)")).toBe("calc() takes one value");
    expect(reason("calc(1px + 2px")).toBe("Missing “)”");
    expect(reason("1px 2px")).toBe("Can't read “2px”");
    expect(reason("fit-content(10px)")).toBe("Can't preview fit-content()");
    expect(reason("var(oops)")).toBe("var() needs a --name");
    expect(reason("var(--brand-blue)")).toBe("Can't preview “#007AFF”");
    expect(reason("calc(1px +")).toBe("Ends too soon");
  });
});

describe("evaluateColor", () => {
  it("reads colours, var() colours and aliases", () => {
    expect(formatHex(evaluateColor("#007AFF") ?? { r: 0, g: 0, b: 0, a: 0 })).toBe("#007AFF");
    const alias = evaluateColor("var(--alias)", VARS);
    expect(alias && formatHex(alias)).toBe("#007AFF");
    const fb = evaluateColor("var(--nope, #fff)", VARS);
    expect(fb && formatHex(fb)).toBe("#FFFFFF");
    expect(evaluateColor("var(--space-md)", VARS)).toBeNull();
    expect(evaluateColor("24px", VARS)).toBeNull();
  });

  it("mixes in oklch and srgb, with or without percentages", () => {
    const half = evaluateColor("color-mix(in srgb, #000000, #ffffff)");
    expect(half && formatHex(half)).toBe("#808080");
    const quarter = evaluateColor("color-mix(in srgb, #000 75%, #fff)");
    expect(quarter && formatHex(quarter)).toBe("#404040");
    const other = evaluateColor("color-mix(in srgb, #000, #fff 25%)");
    expect(other && formatHex(other)).toBe("#404040");
    const lead = evaluateColor("color-mix(in srgb, 25% #000, #fff)");
    expect(lead && formatHex(lead)).toBe("#BFBFBF");
    const ends = evaluateColor("color-mix(in oklch, var(--brand-blue) 100%, var(--ink))", VARS);
    expect(ends && formatHex(ends)).toBe("#007AFF");
    expect(evaluateColor("color-mix(in oklch, var(--ink) 50%, white)", VARS)).not.toBeNull();
  });

  it("refuses mixes it can't work out", () => {
    expect(evaluateColor("color-mix(in hsl, red, blue)")).toBeNull();
    expect(evaluateColor("color-mix(in srgb, #000)")).toBeNull();
    expect(evaluateColor("color-mix(in srgb, #000, nope)")).toBeNull();
    expect(evaluateColor("color-mix(in srgb, #000 0%, #fff 0%)")).toBeNull();
  });

  it("splits arguments only at top-level commas", () => {
    expect(splitArgs("in oklch, rgb(1, 2, 3) 40%, var(--a, #fff)")).toEqual([
      "in oklch",
      "rgb(1, 2, 3) 40%",
      "var(--a, #fff)",
    ]);
  });
});

describe("preview", () => {
  it("writes the result line and notices fluid values", () => {
    expect(preview("clamp(1rem, 2.5vw, 2rem)", { ...ctx, viewportWidth: 1000 })).toMatchObject({
      text: "= 25px at 1000 wide",
      fluid: true,
      ok: true,
    });
    expect(preview("24px", ctx)).toMatchObject({ text: "= 24px at 1440 wide", fluid: false });
    expect(preview("calc(1rem / 3)", ctx).text).toBe("= 5.33px at 1440 wide");
    expect(preview("1.5", ctx).text).toBe("= 1.5");
    expect(preview("var(--alias)", ctx)).toMatchObject({ text: "= #007AFF", color: "#007AFF" });
    expect(preview("auto", ctx)).toMatchObject({
      text: "Can't preview",
      ok: false,
      reason: "Can't preview “auto”",
    });
  });
});

describe("buildFluidClamp", () => {
  const check = (size: Parameters<typeof buildFluidClamp>[0]) => {
    const out = buildFluidClamp(size) as string;
    const root = size.rootSize ?? 16;
    const at = (w: number) => px(out, { viewportWidth: w, rootSize: root });
    expect(at(size.minWidth)).toBeCloseTo(size.minSize, 1);
    expect(at(size.maxWidth)).toBeCloseTo(size.maxSize, 1);
    const lo = Math.min(size.minWidth, size.maxWidth);
    const hi = Math.max(size.minWidth, size.maxWidth);
    const sizeAt = (w: number) =>
      w <= lo
        ? lo === size.minWidth
          ? size.minSize
          : size.maxSize
        : w >= hi
          ? hi === size.maxWidth
            ? size.maxSize
            : size.minSize
          : NaN;
    expect(at(lo - 200)).toBeCloseTo(sizeAt(lo - 200), 1);
    expect(at(hi + 500)).toBeCloseTo(sizeAt(hi + 500), 1);
    const mid = (lo + hi) / 2;
    expect(at(mid)).toBeCloseTo((size.minSize + size.maxSize) / 2, 1);
    return out;
  };

  it("builds the textbook clamp in rem", () => {
    expect(check({ minSize: 16, maxSize: 24, minWidth: 320, maxWidth: 1440 })).toBe(
      "clamp(1rem, 0.8571rem + 0.7143vw, 1.5rem)",
    );
    expect(check({ minSize: 32, maxSize: 64, minWidth: 400, maxWidth: 1200 })).toBe(
      "clamp(2rem, 1rem + 4vw, 4rem)",
    );
  });

  it("writes a negative offset as a subtraction, and drops a zero one", () => {
    expect(check({ minSize: 10, maxSize: 100, minWidth: 375, maxWidth: 1440 })).toMatch(
      /^clamp\(0\.625rem, \S+vw - \S+rem, 6\.25rem\)$/,
    );
    expect(check({ minSize: 10, maxSize: 20, minWidth: 500, maxWidth: 1000 })).toBe(
      "clamp(0.625rem, 2vw, 1.25rem)",
    );
  });

  it("shrinks as well as grows, and works in px or with another root size", () => {
    check({ minSize: 48, maxSize: 24, minWidth: 375, maxWidth: 1440 });
    expect(check({ minSize: 16, maxSize: 24, minWidth: 320, maxWidth: 1440, unit: "px" })).toBe(
      "clamp(16px, 13.7143px + 0.7143vw, 24px)",
    );
    check({ minSize: 20, maxSize: 40, minWidth: 360, maxWidth: 1280, rootSize: 10 });
    check({ minSize: 20, maxSize: 40, minWidth: 1280, maxWidth: 360 });
  });

  it("gives a plain size when both sizes match, and nothing when the widths do", () => {
    expect(buildFluidClamp({ minSize: 16, maxSize: 16, minWidth: 320, maxWidth: 1440 })).toBe("1rem");
    expect(buildFluidClamp({ minSize: 16, maxSize: 24, minWidth: 800, maxWidth: 800 })).toBeNull();
    expect(buildFluidClamp({ minSize: NaN, maxSize: 24, minWidth: 1, maxWidth: 800 })).toBeNull();
  });
});

describe("helpers", () => {
  it("names variables as CSS does", () => {
    expect(cssVarName("brand/blue")).toBe("--brand-blue");
    expect(cssVarName("space md")).toBe("--space-md");
    expect(cssVarName("--already")).toBe("--already");
  });

  it("finds the var( name being typed", () => {
    expect(varQueryAt("calc(var(", 9)).toEqual({ query: "", from: 9 });
    expect(varQueryAt("calc(var(--sp", 13)).toEqual({ query: "--sp", from: 9 });
    expect(varQueryAt("var( --sp) + 1px", 9)).toEqual({ query: "--sp", from: 5 });
    expect(varQueryAt("var(--a) + ", 11)).toBeNull();
    expect(varQueryAt("calc(", 5)).toBeNull();
  });
});
