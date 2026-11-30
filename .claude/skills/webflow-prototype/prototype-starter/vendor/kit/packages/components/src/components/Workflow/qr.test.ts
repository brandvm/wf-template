import { describe, expect, it } from "vitest";
import {
  byteCapacity,
  encodeQR,
  formatBits,
  rsRemainder,
  versionBits,
  versionFor,
  type QRMatrix,
} from "./qr";

// A reader written separately from the encoder, from the standard: it finds the function patterns, reads the
// format, unmasks, walks the data modules, splits the blocks, checks every block's error correction, and parses
// the byte-mode payload. If the encoder put anything in the wrong place, decoding fails.

/** Level M per version: [total codewords, EC per block, blocks]. */
const M: Record<number, [number, number, number]> = {
  1: [26, 10, 1],
  2: [44, 16, 1],
  3: [70, 26, 1],
  4: [100, 18, 2],
  5: [134, 24, 2],
  6: [172, 16, 4],
  7: [196, 18, 4],
  8: [242, 22, 4],
  9: [292, 22, 5],
  10: [346, 26, 5],
};
const ALIGN: Record<number, number[]> = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
};

// GF(256) by log tables, a different route from the encoder's shift-and-add multiply.
const EXP: number[] = [];
const LOG: number[] = new Array(256).fill(0);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x;
  LOG[x] = i;
  x <<= 1;
  if (x & 0x100) x ^= 0x11d;
}
const mul = (a: number, b: number) => (a && b ? (EXP[((LOG[a] ?? 0) + (LOG[b] ?? 0)) % 255] ?? 0) : 0);

/** A codeword block is valid when the polynomial has α^0 … α^(ec−1) as roots. */
function syndromesZero(block: number[], ec: number): boolean {
  for (let i = 0; i < ec; i++) {
    const x = EXP[i] ?? 0;
    let s = 0;
    for (const c of block) s = mul(s, x) ^ c;
    if (s !== 0) return false;
  }
  return true;
}

function functionMap(version: number): boolean[][] {
  const n = 17 + 4 * version;
  const f = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const mark = (x: number, y: number) => {
    if (x >= 0 && y >= 0 && x < n && y < n) (f[y] as boolean[])[x] = true;
  };
  // Finders with separators, and the format areas next to them.
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) mark(x, y);
  for (let y = 0; y < 9; y++) for (let x = n - 8; x < n; x++) mark(x, y);
  for (let y = n - 8; y < n; y++) for (let x = 0; x < 9; x++) mark(x, y);
  for (let i = 0; i < n; i++) {
    mark(6, i);
    mark(i, 6);
  }
  const pos = ALIGN[version] ?? [];
  for (const ax of pos)
    for (const ay of pos) {
      const nearFinder = (ax < 9 && ay < 9) || (ax < 9 && ay > n - 9) || (ax > n - 9 && ay < 9);
      if (nearFinder) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) mark(ax + dx, ay + dy);
    }
  if (version >= 7)
    for (let a = 0; a < 6; a++)
      for (let b = n - 11; b < n - 8; b++) {
        mark(a, b);
        mark(b, a);
      }
  return f;
}

const MASK: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

const dark = (q: QRMatrix, x: number, y: number) => q.modules[y]?.[x] ?? false;

function readFormat(q: QRMatrix): [number, number] {
  const n = q.size;
  const first: [number, number][] = [
    [8, 0],
    [8, 1],
    [8, 2],
    [8, 3],
    [8, 4],
    [8, 5],
    [8, 7],
    [8, 8],
    [7, 8],
    [5, 8],
    [4, 8],
    [3, 8],
    [2, 8],
    [1, 8],
    [0, 8],
  ];
  const second: [number, number][] = [
    ...Array.from({ length: 8 }, (_, i): [number, number] => [n - 1 - i, 8]),
    ...Array.from({ length: 7 }, (_, i): [number, number] => [8, n - 7 + i]),
  ];
  const read = (cells: [number, number][]) =>
    cells.reduce((acc, [x, y], i) => acc | ((dark(q, x, y) ? 1 : 0) << i), 0);
  return [read(first), read(second)];
}

function decode(q: QRMatrix): string {
  const n = q.size;
  const version = (n - 17) / 4;
  const [fmt, fmt2] = readFormat(q);
  expect(fmt2).toBe(fmt);
  const info = fmt ^ 0x5412;
  expect(info >>> 13).toBe(0b00); // level M
  const mask = (info >>> 10) & 7;
  const fixed = functionMap(version);

  // Walk the data modules, two columns at a time, up then down, from the right.
  const bits: number[] = [];
  let up = true;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let k = 0; k < n; k++) {
      const y = up ? n - 1 - k : k;
      for (const x of [col, col - 1]) {
        if (fixed[y]?.[x]) continue;
        const raw = dark(q, x, y);
        bits.push(raw !== (MASK[mask] as (x: number, y: number) => boolean)(x, y) ? 1 : 0);
      }
    }
    up = !up;
  }
  const [total, ec, blocks] = M[version] as [number, number, number];
  const bytes: number[] = [];
  for (let i = 0; i < total; i++) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | (bits[i * 8 + j] ?? 0);
    bytes.push(b);
  }

  // De-interleave: short blocks first, long blocks have one more data codeword.
  const dataTotal = total - ec * blocks;
  const shortData = Math.floor(dataTotal / blocks);
  const longCount = dataTotal % blocks;
  const sizes = Array.from({ length: blocks }, (_, i) => shortData + (i >= blocks - longCount ? 1 : 0));
  const dataBlocks: number[][] = sizes.map(() => []);
  const ecBlocks: number[][] = sizes.map(() => []);
  let p = 0;
  for (let i = 0; i < shortData + 1; i++)
    sizes.forEach((s, b) => {
      if (i < s) (dataBlocks[b] as number[]).push(bytes[p++] ?? 0);
    });
  for (let i = 0; i < ec; i++)
    for (let b = 0; b < blocks; b++) (ecBlocks[b] as number[]).push(bytes[p++] ?? 0);
  dataBlocks.forEach((d, b) => expect(syndromesZero([...d, ...(ecBlocks[b] as number[])], ec)).toBe(true));

  // Parse: mode, length, bytes.
  const stream = dataBlocks.flat();
  const bitAt = (i: number) => ((stream[i >>> 3] ?? 0) >>> (7 - (i & 7))) & 1;
  const take = (from: number, len: number) => {
    let v = 0;
    for (let i = 0; i < len; i++) v = (v << 1) | bitAt(from + i);
    return v;
  };
  expect(take(0, 4)).toBe(0b0100);
  const cBits = version < 10 ? 8 : 16;
  const len = take(4, cBits);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) out[i] = take(4 + cBits + i * 8, 8);
  return new TextDecoder().decode(out);
}

describe("QR encoder", () => {
  it("computes Reed–Solomon codewords for a known block (1-M HELLO WORLD)", () => {
    const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    expect(rsRemainder(data, 10)).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });

  it("matches the published format and version strings", () => {
    expect(formatBits(0)).toBe(0b101010000010010);
    expect(formatBits(1)).toBe(0b101000100100101);
    expect(versionBits(7)).toBe(0x07c94);
    expect(versionBits(10)).toBe(0x0a4d3);
  });

  it("picks the smallest version that holds the text", () => {
    expect(byteCapacity(1)).toBe(14);
    expect(byteCapacity(10)).toBe(213);
    expect(versionFor(14)).toBe(1);
    expect(versionFor(15)).toBe(2);
    expect(versionFor(62)).toBe(4);
    expect(versionFor(63)).toBe(5);
    expect(versionFor(213)).toBe(10);
    expect(versionFor(214)).toBeNull();
    expect(encodeQR("https://a.co").version).toBe(1);
    expect(encodeQR("https://site-a.webflow.io/about").version).toBe(3);
    expect(() => encodeQR("x".repeat(214))).toThrow(RangeError);
  });

  it("draws finders, timing patterns and the dark module", () => {
    const q = encodeQR("https://site-a.webflow.io/");
    const n = q.size;
    expect(n).toBe(17 + 4 * q.version);
    expect(q.modules).toHaveLength(n);
    for (const [ox, oy] of [
      [0, 0],
      [n - 7, 0],
      [0, n - 7],
    ] as const)
      for (let y = 0; y < 7; y++)
        for (let x = 0; x < 7; x++) {
          const d = Math.max(Math.abs(x - 3), Math.abs(y - 3));
          expect(dark(q, ox + x, oy + y)).toBe(d !== 2);
        }
    for (let i = 8; i < n - 8; i++) {
      expect(dark(q, i, 6)).toBe(i % 2 === 0);
      expect(dark(q, 6, i)).toBe(i % 2 === 0);
    }
    expect(dark(q, 8, n - 8)).toBe(true);
  });

  it("writes the version information from version 7", () => {
    const q = encodeQR("https://example.com/" + "a".repeat(100)); // 120 bytes, version 7 at M
    expect(q.version).toBe(7);
    const n = q.size;
    let bits = 0;
    for (let i = 0; i < 18; i++) if (dark(q, n - 11 + (i % 3), Math.floor(i / 3))) bits |= 1 << i;
    expect(bits).toBe(0x07c94);
  });

  it.each([
    "https://a.co",
    "https://site-a.webflow.io/about",
    "https://site-a.webflow.io/work/case-study?weftly=a1c9f2e",
    "https://staging.example.com/" + "p".repeat(70),
    "https://staging.example.com/" + "q".repeat(120),
    "https://staging.example.com/" + "r".repeat(150),
    "https://staging.example.com/" + "s".repeat(185),
    "https://café.example/ünïcode",
  ])("decodes back to the same text: %s", (text) => {
    const q = encodeQR(text);
    expect(decode(q)).toBe(text);
  });

  it("covers every version from 1 to 10 and decodes each", () => {
    const seen = new Set<number>();
    for (let v = 1; v <= 10; v++) {
      const text = "h".repeat(byteCapacity(v));
      const q = encodeQR(text);
      expect(q.version).toBe(v);
      expect(decode(q)).toBe(text);
      seen.add(q.version);
    }
    expect(seen.size).toBe(10);
  });
});
