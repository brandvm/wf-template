// A small QR code encoder: byte mode, error correction level M, versions 1 to 10 (up to 213 bytes of UTF-8,
// plenty for a link). Pure and dependency-free, following ISO/IEC 18004. The output is a square grid of
// modules, `true` for dark, without the quiet zone.

/** A finished QR code. */
export interface QRMatrix {
  /** 1 to 10. */
  version: number;
  /** Modules per side: 17 + 4 × version. */
  size: number;
  /** The mask pattern chosen, 0 to 7. */
  mask: number;
  /** Rows of modules, top to bottom; `true` is dark. */
  modules: boolean[][];
}

/** Level M, per version 1–10: [total codewords, EC codewords per block, blocks]. */
const BLOCKS: readonly (readonly [number, number, number])[] = [
  [26, 10, 1],
  [44, 16, 1],
  [70, 26, 1],
  [100, 18, 2],
  [134, 24, 2],
  [172, 16, 4],
  [196, 18, 4],
  [242, 22, 4],
  [292, 22, 5],
  [346, 26, 5],
];

/** Alignment pattern centres per version (both axes). */
const ALIGN: readonly (readonly number[])[] = [
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];

export const MAX_VERSION = 10;

const countBits = (version: number) => (version < 10 ? 8 : 16);

/** Data codewords a version holds at level M. */
export function dataCodewords(version: number): number {
  const [total, ec, blocks] = BLOCKS[version - 1] ?? [0, 0, 0];
  return total - ec * blocks;
}

/** How many bytes fit in a version at level M, in byte mode. */
export function byteCapacity(version: number): number {
  return Math.floor((dataCodewords(version) * 8 - 4 - countBits(version)) / 8);
}

/** The smallest version that holds this many bytes, or null when even version 10 is too small. */
export function versionFor(byteLength: number): number | null {
  for (let v = 1; v <= MAX_VERSION; v++) if (byteLength <= byteCapacity(v)) return v;
  return null;
}

/* ---------- Reed–Solomon over GF(256), polynomial 0x11D ---------- */

function gfMul(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}

function rsDivisor(degree: number): number[] {
  const out = new Array<number>(degree).fill(0);
  out[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      out[j] = gfMul(out[j] ?? 0, root);
      if (j + 1 < degree) out[j] = (out[j] ?? 0) ^ (out[j + 1] ?? 0);
    }
    root = gfMul(root, 0x02);
  }
  return out;
}

/** The error correction codewords for one block of data. */
export function rsRemainder(data: readonly number[], degree: number): number[] {
  const divisor = rsDivisor(degree);
  const out = new Array<number>(degree).fill(0);
  for (const b of data) {
    const factor = b ^ (out.shift() ?? 0);
    out.push(0);
    divisor.forEach((coef, i) => (out[i] = (out[i] ?? 0) ^ gfMul(coef, factor)));
  }
  return out;
}

/* ---------- Format and version information (BCH codes) ---------- */

/** The 15 format bits for level M and a mask, already XORed with 0x5412. */
export function formatBits(mask: number): number {
  const data = (0b00 << 3) | mask; // level M is 00
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}

/** The 18 version bits, for version 7 and up. */
export function versionBits(version: number): number {
  let rem = version;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  return (version << 12) | rem;
}

const bit = (x: number, i: number) => ((x >>> i) & 1) !== 0;

/* ---------- Masks ---------- */

const MASKS: readonly ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** Whether mask `m` flips the module at column x, row y. */
export const maskAt = (m: number, x: number, y: number): boolean => MASKS[m]?.(x, y) ?? false;

/* ---------- Building the grid ---------- */

class Grid {
  readonly modules: boolean[][];
  readonly fixed: boolean[][];
  constructor(readonly size: number) {
    this.modules = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
    this.fixed = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  }
  set(x: number, y: number, dark: boolean) {
    const row = this.modules[y];
    const fixedRow = this.fixed[y];
    if (!row || !fixedRow) return;
    row[x] = dark;
    fixedRow[x] = true;
  }
  get(x: number, y: number) {
    return this.modules[y]?.[x] ?? false;
  }
  isFixed(x: number, y: number) {
    return this.fixed[y]?.[x] ?? false;
  }
}

function drawFinder(g: Grid, cx: number, cy: number) {
  for (let dy = -4; dy <= 4; dy++)
    for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || y < 0 || x >= g.size || y >= g.size) continue;
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      g.set(x, y, d !== 2 && d !== 4);
    }
}

function drawAlignment(g: Grid, cx: number, cy: number) {
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) g.set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
}

function drawFormat(g: Grid, mask: number) {
  const bits = formatBits(mask);
  const n = g.size;
  // Around the top-left finder.
  for (let i = 0; i <= 5; i++) g.set(8, i, bit(bits, i));
  g.set(8, 7, bit(bits, 6));
  g.set(8, 8, bit(bits, 7));
  g.set(7, 8, bit(bits, 8));
  for (let i = 9; i < 15; i++) g.set(14 - i, 8, bit(bits, i));
  // The copy split between the other two finders.
  for (let i = 0; i < 8; i++) g.set(n - 1 - i, 8, bit(bits, i));
  for (let i = 8; i < 15; i++) g.set(8, n - 15 + i, bit(bits, i));
  g.set(8, n - 8, true); // the dark module
}

function drawVersion(g: Grid, version: number) {
  if (version < 7) return;
  const bits = versionBits(version);
  for (let i = 0; i < 18; i++) {
    const a = g.size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    g.set(a, b, bit(bits, i));
    g.set(b, a, bit(bits, i));
  }
}

function drawFunctionPatterns(g: Grid, version: number) {
  const n = g.size;
  for (let i = 0; i < n; i++) {
    g.set(6, i, i % 2 === 0);
    g.set(i, 6, i % 2 === 0);
  }
  drawFinder(g, 3, 3);
  drawFinder(g, n - 4, 3);
  drawFinder(g, 3, n - 4);
  const pos = ALIGN[version - 1] ?? [];
  const last = pos.length - 1;
  pos.forEach((x, i) =>
    pos.forEach((y, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
      drawAlignment(g, x, y);
    }),
  );
  drawFormat(g, 0); // reserves the area; drawn for real once the mask is chosen
  drawVersion(g, version);
}

/** The order data modules are filled in: two-column strips, zigzagging up and down from the right. */
export function dataOrder(isFixed: (x: number, y: number) => boolean, size: number): [number, number][] {
  const out: [number, number][] = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5; // skip the vertical timing column
    for (let v = 0; v < size; v++)
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - v : v;
        if (!isFixed(x, y)) out.push([x, y]);
      }
  }
  return out;
}

/** Splits data into blocks, adds error correction to each, and interleaves them. */
export function interleave(data: readonly number[], version: number): number[] {
  const [total, ec, blocks] = BLOCKS[version - 1] ?? [0, 0, 1];
  const shortBlocks = blocks - (total % blocks);
  const shortLen = Math.floor(total / blocks); // data + ec, for a short block
  const all: number[][] = [];
  let k = 0;
  for (let i = 0; i < blocks; i++) {
    const len = shortLen - ec + (i < shortBlocks ? 0 : 1);
    const block = data.slice(k, k + len);
    k += len;
    const ecc = rsRemainder(block, ec);
    if (i < shortBlocks) block.push(-1); // a gap so every block lines up
    all.push([...block, ...ecc]);
  }
  const out: number[] = [];
  const width = all[0]?.length ?? 0;
  for (let i = 0; i < width; i++)
    for (const block of all) {
      const v = block[i];
      if (v !== undefined && v >= 0) out.push(v);
    }
  return out;
}

/** Mode, length, bytes, terminator and padding, as codewords. */
function dataStream(bytes: Uint8Array, version: number): number[] {
  const capacity = dataCodewords(version) * 8;
  const bits: number[] = [];
  const push = (value: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  push(0b0100, 4); // byte mode
  push(bytes.length, countBits(version));
  for (const b of bytes) push(b, 8);
  push(0, Math.min(4, capacity - bits.length));
  push(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) push(pad, 8);
  const out: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | (bits[i + j] ?? 0);
    out.push(byte);
  }
  return out;
}

/* ---------- Choosing a mask: the four penalty rules ---------- */

function penalty(m: boolean[][]): number {
  const n = m.length;
  let score = 0;
  const at = (x: number, y: number) => m[y]?.[x] ?? false;
  // Rule 1: runs of five or more of one colour, in rows and columns.
  for (let a = 0; a < n; a++)
    for (const horizontal of [true, false]) {
      let run = 1;
      for (let b = 1; b <= n; b++) {
        const same = b < n && (horizontal ? at(b, a) === at(b - 1, a) : at(a, b) === at(a, b - 1));
        if (same) run++;
        else {
          if (run >= 5) score += 3 + (run - 5);
          run = 1;
        }
      }
    }
  // Rule 2: 2 × 2 blocks of one colour.
  for (let y = 0; y < n - 1; y++)
    for (let x = 0; x < n - 1; x++) {
      const c = at(x, y);
      if (c === at(x + 1, y) && c === at(x, y + 1) && c === at(x + 1, y + 1)) score += 3;
    }
  // Rule 3: patterns that look like a finder (1:1:3:1:1 with four light modules on one side).
  const A = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const B = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  for (let a = 0; a < n; a++)
    for (let b = 0; b + 11 <= n; b++)
      for (const horizontal of [true, false]) {
        const cell = (i: number) => ((horizontal ? at(b + i, a) : at(a, b + i)) ? 1 : 0);
        if (A.every((v, i) => cell(i) === v) || B.every((v, i) => cell(i) === v)) score += 40;
      }
  // Rule 4: how far the share of dark modules is from half.
  let dark = 0;
  for (const row of m) for (const v of row) if (v) dark++;
  const total = n * n;
  const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
  score += Math.max(0, k) * 10;
  return score;
}

/**
 * Encodes text as a QR code at error correction level M, in byte mode (UTF-8), using the smallest version from
 * 1 to 10 that fits. Throws a RangeError when the text is longer than 213 bytes.
 */
export function encodeQR(text: string): QRMatrix {
  const bytes = new TextEncoder().encode(text);
  const version = versionFor(bytes.length);
  if (version === null)
    throw new RangeError(
      `Too long for a QR code: ${bytes.length} bytes, and up to ${byteCapacity(MAX_VERSION)} fit.`,
    );
  const size = 17 + 4 * version;
  const base = new Grid(size);
  drawFunctionPatterns(base, version);

  const codewords = interleave(dataStream(bytes, version), version);
  const order = dataOrder((x, y) => base.isFixed(x, y), size);
  order.forEach(([x, y], i) => {
    const byte = codewords[i >>> 3];
    // Modules past the last codeword (the remainder bits) stay light.
    const row = base.modules[y];
    if (byte !== undefined && row) row[x] = bit(byte, 7 - (i & 7));
  });

  let best = { mask: 0, modules: base.modules, score: Infinity };
  for (let mask = 0; mask < 8; mask++) {
    const g = new Grid(size);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const v = base.get(x, y);
        if (base.isFixed(x, y)) g.set(x, y, v);
        else {
          const row = g.modules[y];
          if (row) row[x] = v !== maskAt(mask, x, y);
        }
      }
    drawFormat(g, mask);
    const score = penalty(g.modules);
    if (score < best.score) best = { mask, modules: g.modules, score };
  }
  return { version, size, mask: best.mask, modules: best.modules };
}
