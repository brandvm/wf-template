/* The ThinkingOrb's drawing: a few dozen to a hundred and fifty dots, placed in a unit space (x and y from -1 to 1,
   y up; z from -1 at the back to 1 at the front) and painted back to front on a 2D canvas. Nearer dots are larger
   and brighter, which is all the depth the eye needs at 16 to 64 px. One colour, from the CSS; only alpha varies.
   Learned from Thinking Orbs by Jakub Antalik (libraries.dev, MIT): the Fibonacci sphere, the turn-then-tip
   projection and depth-based size and alpha. Written for Weftly; the four motions are our own. */

export type OrbState = "thinking" | "searching" | "working" | "listening";

interface Dot {
  x: number;
  y: number;
  z: number;
  /** Size, where 1 is the base dot for this orb's size. */
  r: number;
  /** Alpha, 0 to 1. */
  a: number;
}

type Vec = readonly [number, number, number];

const TAU = Math.PI * 2;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** n points spread evenly over the unit sphere: each one a golden angle round from the last, a step further down. */
function fibonacciSphere(n: number): Vec[] {
  const points: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const across = Math.sqrt(1 - y * y);
    const angle = i * GOLDEN_ANGLE;
    points.push([Math.cos(angle) * across, y, Math.sin(angle) * across]);
  }
  return points;
}

/** Turns a point round the vertical axis by `yaw`, then tips its top toward the viewer by `tilt`. */
function view([x, y, z]: Vec, yaw: number, tilt: number): Vec {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = x * cy + z * sy;
  const z1 = z * cy - x * sy;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  return [x1, y * ct - z1 * st, y * st + z1 * ct];
}

/** 0 at the back of the unit sphere, 1 at the front. */
const nearness = (z: number) => (z + 1) / 2;

/** The sphere's points, cached per count: they never change, only how they're turned. */
const spheres = new Map<number, Vec[]>();
function sphereOf(n: number): Vec[] {
  let points = spheres.get(n);
  if (!points) spheres.set(n, (points = fibonacciSphere(n)));
  return points;
}

/** Thinking: a globe of dots turning slowly, with a soft band of light sweeping its face. */
function thinking(t: number, detail: number): Dot[] {
  const yaw = t * 0.7;
  const tilt = 0.42 + 0.05 * Math.sin(t * 0.4);
  const sweep = t * 1.6;
  return sphereOf(Math.round(42 + 108 * detail)).map((p) => {
    const [x, y, z] = view(p, yaw, tilt);
    const near = nearness(z);
    // How close this dot's longitude (turned with the globe) is to the sweep, front side only.
    const lon = Math.atan2(p[2], p[0]) - yaw - sweep;
    const off = Math.atan2(Math.sin(lon), Math.cos(lon));
    const lit = Math.exp(-(off * off) / 0.25) * Math.max(0, z);
    return { x, y, z, r: 0.45 + 0.75 * near + 0.5 * lit, a: 0.16 + 0.7 * near ** 1.4 + 0.3 * lit };
  });
}

/** One circle of radius 1 in a plane leaning `lean` from flat, its points at `angle`. */
function orbitPoint(angle: number, lean: number, radius: number): Vec {
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  return [x * Math.cos(lean), x * Math.sin(lean), z];
}

/** Searching: two tilted orbits, each with a bright point and its fading trail going round, the other way. */
function searching(t: number, detail: number): Dot[] {
  const dots: Dot[] = [];
  const yaw = t * 0.35;
  const tilt = 0.38;
  const ghosts = Math.round(18 + 18 * detail);
  const trail = Math.round(5 + 5 * detail);
  const orbits = [
    { lean: 0.62, radius: 0.92, speed: 1.9, phase: 0 },
    { lean: -0.62, radius: 0.92, speed: -1.5, phase: 2.1 },
  ];
  for (const orbit of orbits) {
    for (let i = 0; i < ghosts; i++) {
      const [x, y, z] = view(orbitPoint((i / ghosts) * TAU, orbit.lean, orbit.radius), yaw, tilt);
      dots.push({ x, y, z, r: 0.5, a: 0.1 + 0.18 * nearness(z) });
    }
    const head = t * orbit.speed + orbit.phase;
    const back = Math.sign(orbit.speed) * 0.11;
    for (let k = 0; k < trail; k++) {
      const [x, y, z] = view(orbitPoint(head - k * back, orbit.lean, orbit.radius), yaw, tilt);
      const fade = 1 - k / trail;
      dots.push({
        x,
        y,
        z,
        r: (0.7 + 0.7 * nearness(z)) * (0.55 + 0.45 * fade),
        a: (0.35 + 0.65 * nearness(z)) * fade,
      });
    }
  }
  // A small, faint core, so the orb still reads as one round thing between the orbits.
  for (const p of sphereOf(14)) {
    const [x, y, z] = view(p, -yaw * 1.4, tilt);
    dots.push({ x: x * 0.3, y: y * 0.3, z: z * 0.3, r: 0.5, a: 0.12 + 0.2 * nearness(z) });
  }
  return dots;
}

/** Working: a ring that breathes in and out, a ripple running round it and a light chasing the ripple. */
function working(t: number, detail: number): Dot[] {
  const dots: Dot[] = [];
  const rings = [
    { n: Math.round(26 + 22 * detail), radius: 0.8, alpha: 1, beat: 0 },
    { n: Math.round(14 + 12 * detail), radius: 0.46, alpha: 0.45, beat: Math.PI },
  ];
  for (const ring of rings) {
    const breath = 1 + 0.09 * Math.sin(t * 2.4 + ring.beat);
    for (let i = 0; i < ring.n; i++) {
      const angle = (i / ring.n) * TAU;
      const ripple = 0.05 * Math.sin(angle * 3 - t * 3);
      const radius = ring.radius * (breath + ripple);
      const light = (0.5 + 0.5 * Math.cos(angle - t * 2.2)) ** 2;
      dots.push({
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        z: 0,
        r: 0.6 + 0.6 * light,
        a: ring.alpha * (0.25 + 0.75 * light),
      });
    }
  }
  return dots;
}

/** Listening: columns of dots rising and falling like a voice's waveform, held inside the circle. */
function listening(t: number, detail: number): Dot[] {
  const dots: Dot[] = [];
  const columns = Math.round(7 + 6 * detail);
  const rows = Math.round(5 + 5 * detail);
  for (let c = 0; c < columns; c++) {
    const x = -0.82 + (1.64 * c) / (columns - 1);
    const room = Math.sqrt(Math.max(0, 1 - (x / 0.92) ** 2));
    const level = 0.5 + 0.5 * Math.sin(t * 3.4 - c * 0.85);
    const swell = 0.65 + 0.35 * Math.sin(t * 1.7 + c * 1.3);
    const height = room * (0.18 + 0.72 * level * swell);
    for (let r = 0; r < rows; r++) {
      const y = height * (-1 + (2 * r) / (rows - 1));
      const centre = 1 - Math.abs(y) / Math.max(height, 0.01);
      dots.push({
        x,
        y,
        z: 0,
        r: 0.6 + 0.35 * level,
        a: 0.3 + 0.7 * (0.4 + 0.6 * centre) * (0.5 + 0.5 * level),
      });
    }
  }
  return dots;
}

const STATES: Record<OrbState, (t: number, detail: number) => Dot[]> = {
  thinking,
  searching,
  working,
  listening,
};

/** The dots of one frame, back to front. `size` is the orb's width in CSS px (16 to 64); `t` is in seconds. */
export function orbFrame(state: OrbState, size: number, t: number): Dot[] {
  const detail = Math.min(1, Math.max(0, (size - 16) / 48));
  return STATES[state](t, detail).sort((a, b) => a.z - b.z);
}

/** Paints one frame onto a context already scaled to CSS px, in one colour. */
export function drawOrb(
  ctx: CanvasRenderingContext2D,
  state: OrbState,
  size: number,
  t: number,
  color: string,
) {
  const half = size / 2;
  const reach = half * 0.86;
  const base = 0.5 + size / 48;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = color;
  for (const dot of orbFrame(state, size, t)) {
    if (dot.a < 0.02) continue;
    ctx.globalAlpha = Math.min(1, dot.a);
    ctx.beginPath();
    ctx.arc(half + dot.x * reach, half - dot.y * reach, Math.max(0.35, dot.r * base), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
