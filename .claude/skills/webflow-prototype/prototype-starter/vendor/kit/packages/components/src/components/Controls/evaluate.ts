// The value editor's engine: a tokenizer for syntax colouring and var() completion, an evaluator for
// calc(), clamp(), min() and max() over lengths and var(), a colour reader for color-mix(), and the
// builder for fluid clamp() sizes. Pure functions, no DOM.
import { formatHex, mixOklch, parseColor, type Rgba } from "./color";
import { trim } from "./parts";
import { pxPer } from "./units";

/* ---------- Tokens ---------- */

export type TokenKind =
  "func" | "var" | "number" | "hex" | "string" | "ident" | "op" | "paren" | "comma" | "space" | "other";

export interface Token {
  kind: TokenKind;
  text: string;
  /** Where it starts in the source. */
  start: number;
  /** For numbers: the number and its unit ("" for none). */
  value?: number;
  unit?: string;
}

const RULES: [TokenKind, RegExp][] = [
  ["space", /\s+/y],
  ["string", /"(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?/y],
  ["number", /(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?(?:%|[a-z]+)?/iy],
  ["var", /--[\w-]*/y],
  ["ident", /-?[a-z_][\w-]*/iy],
  ["hex", /#[0-9a-f]+/iy],
  ["op", /[+*/-]/y],
  ["paren", /[()]/y],
  ["comma", /,/y],
  ["other", /[^]/y],
];

/** Splits a CSS value into tokens. Every character belongs to exactly one token, so they rebuild the text. */
export function tokenize(text: string): Token[] {
  const out: Token[] = [];
  let at = 0;
  while (at < text.length) {
    for (const [kind, re] of RULES) {
      re.lastIndex = at;
      const m = re.exec(text);
      if (!m || m[0] === "") continue;
      const t: Token = { kind, text: m[0], start: at };
      if (kind === "ident" && text[at + m[0].length] === "(") t.kind = "func";
      if (kind === "number") {
        const n = /^((?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(.*)$/i.exec(m[0]);
        t.value = Number(n?.[1]);
        t.unit = (n?.[2] ?? "").toLowerCase();
      }
      out.push(t);
      at += m[0].length;
      break;
    }
  }
  return out;
}

/* ---------- Variables ---------- */

/** A variable the editor knows: its name (with or without the leading dashes), value and type. */
export interface EditorVariable {
  name: string;
  value: string;
  type?: string;
}

/** "brand/blue" and "--brand-blue" both become "--brand-blue". */
export function cssVarName(name: string): string {
  const t = name.trim();
  return t.startsWith("--") ? t : `--${t.replace(/[/\s]+/g, "-")}`;
}

/* ---------- Evaluating lengths ---------- */

export interface EvalContext {
  /** The viewport width in px, for vw. */
  viewportWidth: number;
  /** The viewport height in px, for vh. Defaults to 900. */
  viewportHeight?: number;
  /** The root font size in px, for rem. Defaults to 16. */
  rootSize?: number;
  /** The element's font size in px, for em. Defaults to the root size. */
  emSize?: number;
  /** What 100% is in px. Without it, % can't be previewed. */
  percentOf?: number;
  /** The variables var() can read. */
  variables?: readonly EditorVariable[];
}

/** A length in px, a plain number, or why the value can't be worked out. */
export type EvalResult =
  { ok: true; kind: "length" | "number"; value: number } | { ok: false; reason: string };

type Num = { kind: "length" | "number"; value: number };
class CantPreview extends Error {}
const fail = (reason: string): never => {
  throw new CantPreview(reason);
};

const MATH = new Set(["calc", "min", "max", "clamp"]);

class Parser {
  private i = 0;
  private readonly tokens: Token[];
  constructor(
    text: string,
    private readonly ctx: EvalContext,
    private readonly seen: ReadonlySet<string>,
  ) {
    this.tokens = tokenize(text).filter((t) => t.kind !== "space");
  }

  run(): Num {
    if (this.tokens.length === 0) fail("It's empty");
    const v = this.sum();
    if (this.peek()) fail(`Can't read “${this.peek()?.text}”`);
    return v;
  }

  private peek(): Token | undefined {
    return this.tokens[this.i];
  }
  private next(): Token | undefined {
    return this.tokens[this.i++];
  }
  private expect(text: string) {
    const t = this.next();
    if (t?.text !== text) fail(t ? `Expected “${text}” before “${t.text}”` : `Missing “${text}”`);
  }

  private sum(): Num {
    let left = this.product();
    for (let t = this.peek(); t?.kind === "op" && (t.text === "+" || t.text === "-"); t = this.peek()) {
      this.i++;
      const right = this.product();
      if (left.kind !== right.kind) fail("Adds a length to a plain number");
      left = { kind: left.kind, value: t.text === "+" ? left.value + right.value : left.value - right.value };
    }
    return left;
  }

  private product(): Num {
    let left = this.unary();
    for (let t = this.peek(); t?.kind === "op" && (t.text === "*" || t.text === "/"); t = this.peek()) {
      this.i++;
      const right = this.unary();
      if (t.text === "*") {
        if (left.kind === "length" && right.kind === "length") fail("Multiplies two lengths");
        left = { kind: left.kind === "length" ? "length" : right.kind, value: left.value * right.value };
      } else {
        if (right.kind === "length") fail("Divides by a length");
        if (right.value === 0) fail("Divides by zero");
        left = { kind: left.kind, value: left.value / right.value };
      }
    }
    return left;
  }

  private unary(): Num {
    const t = this.peek();
    if (t?.kind === "op" && (t.text === "-" || t.text === "+")) {
      this.i++;
      const v = this.unary();
      return t.text === "-" ? { ...v, value: -v.value } : v;
    }
    return this.primary();
  }

  private args(): Num[] {
    const out = [this.sum()];
    while (this.peek()?.kind === "comma") {
      this.i++;
      out.push(this.sum());
    }
    this.expect(")");
    return out;
  }

  private primary(): Num {
    const t = this.next();
    if (!t) return fail("Ends too soon");
    if (t.kind === "number") return this.number(t);
    if (t.text === "(") {
      const v = this.sum();
      this.expect(")");
      return v;
    }
    if (t.kind === "func") {
      const name = t.text.toLowerCase();
      this.expect("(");
      if (name === "var") return this.variable();
      if (!MATH.has(name)) return fail(`Can't preview ${name}()`);
      const args = this.args();
      const kinds = new Set(args.map((a) => a.kind));
      if (kinds.size > 1) fail(`Mixes lengths and plain numbers in ${name}()`);
      const kind = args[0]?.kind ?? "number";
      const values = args.map((a) => a.value);
      if (name === "calc") {
        if (args.length !== 1) fail("calc() takes one value");
        return args[0] as Num;
      }
      if (name === "clamp") {
        if (args.length !== 3) fail("clamp() takes three values");
        const [lo, mid, hi] = values as [number, number, number];
        return { kind, value: Math.max(lo, Math.min(mid, hi)) };
      }
      return { kind, value: name === "min" ? Math.min(...values) : Math.max(...values) };
    }
    return fail(`Can't preview “${t.text}”`);
  }

  private number(t: Token): Num {
    const value = t.value ?? 0;
    if (!t.unit) return { kind: "number", value };
    const per = pxPer(t.unit, {
      rootSize: this.ctx.rootSize,
      emSize: this.ctx.emSize,
      percentOf: this.ctx.percentOf,
      viewportWidth: this.ctx.viewportWidth,
      viewportHeight: this.ctx.viewportHeight ?? 900,
    });
    if (per === null) fail(t.unit === "%" ? "Needs to know what 100% is" : `Can't preview ${t.unit}`);
    return { kind: "length", value: value * (per as number) };
  }

  private variable(): Num {
    const name = this.next();
    if (name?.kind !== "var") return fail("var() needs a --name");
    const found = this.ctx.variables?.find((v) => cssVarName(v.name) === name.text);
    if (this.peek()?.kind === "comma") {
      this.i++;
      if (found) {
        // The fallback isn't used, and can be anything: skip to the bracket that closes var().
        for (let depth = 0; ;) {
          const t = this.next();
          if (!t) fail("Missing “)”");
          else if (t.text === "(") depth++;
          else if (t.text === ")" && depth-- === 0) break;
        }
        return this.read(name.text, found.value);
      }
      const fallback = this.sum();
      this.expect(")");
      return fallback;
    }
    this.expect(")");
    if (!found) return fail(`${name.text} isn't a variable here`);
    return this.read(name.text, found.value);
  }

  private read(name: string, value: string): Num {
    if (this.seen.has(name)) fail(`${name} refers to itself`);
    return new Parser(value, this.ctx, new Set([...this.seen, name])).run();
  }
}

/**
 * Works out a length or number: plain values, calc(), clamp(), min() and max() over px, rem, em, %, vw,
 * vh and var(), at the context's viewport width and root size. Says why when it can't.
 */
export function evaluate(text: string, ctx: EvalContext): EvalResult {
  try {
    const v = new Parser(text, ctx, new Set()).run();
    if (!Number.isFinite(v.value)) return { ok: false, reason: "The result isn't a finite number" };
    return { ok: true, kind: v.kind, value: v.value };
  } catch (e) {
    if (e instanceof CantPreview) return { ok: false, reason: e.message };
    throw e;
  }
}

/* ---------- Colours ---------- */

/** Splits function arguments at the commas that aren't inside brackets. */
export function splitArgs(inner: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i];
    if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (c === "," && depth === 0) {
      out.push(inner.slice(from, i).trim());
      from = i + 1;
    }
  }
  out.push(inner.slice(from).trim());
  return out;
}

const mixSrgb = (a: Rgba, b: Rgba, t: number): Rgba => ({
  r: a.r + (b.r - a.r) * t,
  g: a.g + (b.g - a.g) * t,
  b: a.b + (b.b - a.b) * t,
  a: a.a + (b.a - a.a) * t,
});

/**
 * Reads a colour value: any colour the picker reads, var() pointing at one, or color-mix() in oklch or
 * srgb. Null when it isn't a colour it can work out.
 */
export function evaluateColor(
  text: string,
  variables: readonly EditorVariable[] = [],
  seen: ReadonlySet<string> = new Set(),
): Rgba | null {
  const t = text.trim();
  const plain = parseColor(t);
  if (plain) return plain;
  const v = /^var\(\s*(--[\w-]+)\s*(?:,([^]*))?\)$/i.exec(t);
  if (v) {
    const name = v[1] as string;
    const found = variables.find((x) => cssVarName(x.name) === name);
    if (found && !seen.has(name)) return evaluateColor(found.value, variables, new Set([...seen, name]));
    return !found && v[2] ? evaluateColor(v[2], variables, seen) : null;
  }
  const mix = /^color-mix\(([^]*)\)$/i.exec(t);
  if (!mix) return null;
  const [space, a, b, extra] = splitArgs(mix[1] as string);
  const how = /^in\s+(oklch|srgb)$/i.exec(space ?? "");
  if (!how || !a || !b || extra !== undefined) return null;
  const part = (s: string) => {
    const m = /^(?:(\d+(?:\.\d+)?)%\s+)?([^]*?)(?:\s+(\d+(?:\.\d+)?)%)?$/.exec(s);
    const pct = m?.[1] ?? m?.[3];
    return {
      color: evaluateColor(m?.[2] ?? "", variables, seen),
      pct: pct === undefined ? null : Number(pct),
    };
  };
  const [x, y] = [part(a), part(b)];
  if (!x.color || !y.color) return null;
  const p = x.pct ?? (y.pct === null ? 50 : 100 - y.pct);
  const q = y.pct ?? 100 - p;
  if (p + q <= 0) return null;
  const toward = q / (p + q);
  return how[1]?.toLowerCase() === "oklch"
    ? mixOklch(x.color, y.color, toward)
    : mixSrgb(x.color, y.color, toward);
}

/* ---------- Result line ---------- */

/** What the value editor shows under the editor: "= 24px at 1440 wide", "= #7A5CFF", "Can't preview". */
export interface Preview {
  /** The text of the line. */
  text: string;
  /** A colour to show as a swatch, when the value is one. */
  color?: string;
  /** Whether the value changes with the viewport width. */
  fluid: boolean;
  ok: boolean;
  /** Why it can't be previewed. */
  reason?: string;
}

export function preview(text: string, ctx: EvalContext): Preview {
  const color = evaluateColor(text, ctx.variables);
  if (color) {
    const hex = formatHex(color);
    return { text: `= ${hex}`, color: hex, fluid: false, ok: true };
  }
  const r = evaluate(text, ctx);
  if (!r.ok) return { text: "Can't preview", fluid: false, ok: false, reason: r.reason };
  // Fluid if it comes out differently at any common width.
  const fluid = [320, 375, 768, 1024, 1280, 1440, 1920].some((w) => {
    const other = evaluate(text, { ...ctx, viewportWidth: w });
    return other.ok && Math.abs(other.value - r.value) > 1e-9;
  });
  return {
    text:
      r.kind === "length" ? `= ${trim(r.value, 2)}px at ${ctx.viewportWidth} wide` : `= ${trim(r.value, 4)}`,
    fluid,
    ok: true,
  };
}

/* ---------- Fluid sizes ---------- */

export interface FluidSize {
  /** The size at `minWidth`, in px. */
  minSize: number;
  /** The size at `maxWidth`, in px. */
  maxSize: number;
  /** The viewport width where the size starts to change, in px. */
  minWidth: number;
  /** The viewport width where it stops changing, in px. */
  maxWidth: number;
  /** The root font size, for rem. Defaults to 16. */
  rootSize?: number;
  /** Write sizes in rem (the default, so they follow the reader's font size) or px. */
  unit?: "rem" | "px";
}

/**
 * A clamp() that is `minSize` up to `minWidth`, `maxSize` from `maxWidth`, and grows (or shrinks) in a
 * straight line between: "clamp(1rem, 0.5rem + 2.5vw, 1.5rem)". Null when the two widths are the same.
 */
export function buildFluidClamp({
  minSize,
  maxSize,
  minWidth,
  maxWidth,
  rootSize = 16,
  unit = "rem",
}: FluidSize): string | null {
  if (minWidth === maxWidth || ![minSize, maxSize, minWidth, maxWidth].every(Number.isFinite)) return null;
  const per = unit === "rem" ? rootSize : 1;
  const len = (px: number) => `${trim(px / per, 4)}${unit}`;
  if (minSize === maxSize) return len(minSize);
  const slope = (maxSize - minSize) / (maxWidth - minWidth);
  const intercept = minSize - slope * minWidth;
  const vw = `${trim(slope * 100, 4)}vw`;
  const b = Number(trim(intercept / per, 4));
  const middle = b === 0 ? vw : b > 0 ? `${len(intercept)} + ${vw}` : `${vw} - ${len(-intercept)}`;
  return `clamp(${len(Math.min(minSize, maxSize))}, ${middle}, ${len(Math.max(minSize, maxSize))})`;
}

/* ---------- Completion ---------- */

/** When the caret sits just after "var(" (and maybe part of a name), the name typed so far and where it starts. */
export function varQueryAt(text: string, caret: number): { query: string; from: number } | null {
  const m = /var\(\s*(-{0,2}[\w-]*)$/i.exec(text.slice(0, caret));
  if (!m) return null;
  const query = m[1] ?? "";
  return { query, from: caret - query.length };
}
