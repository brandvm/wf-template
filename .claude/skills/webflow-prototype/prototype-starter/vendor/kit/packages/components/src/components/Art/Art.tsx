// Empty-state illustrations, redrawn in Weftly's colours after three of affectUI's (MIT; see
// THIRD-PARTY-NOTICES.md): Integration Beam, Layer Stack and Tab Overload. Plain SVG with CSS motion; all of
// it is decorative and stops under reduced motion.
import type { CSSProperties } from "react";
import { ICONS, type IconName } from "../../icons";

function Tile({ x, y, icon }: { x: number; y: number; icon: IconName }) {
  const s = 34;
  return (
    <g className="art-tile">
      <rect x={x} y={y} width={s} height={s} rx={s * 0.3} />
      <svg
        x={x + (s - 16) / 2}
        y={y + (s - 16) / 2}
        width={16}
        height={16}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        dangerouslySetInnerHTML={{ __html: ICONS[icon] }}
      />
    </g>
  );
}

const delay = (seconds: number): CSSProperties => ({ animationDelay: `${seconds}s` });

/** Webflow, Figma and your code flow into Weftly and out to the client, their phone and your teammates. */
export function ArtBeam() {
  const rows = [30, 75, 120];
  const hub = { x: 180, y: 75 };
  const curve = (x1: number, y1: number, x2: number, y2: number) => {
    const mx = (x1 + x2) / 2;
    return `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
  };
  const beams = [
    ...rows.map((y, i) => ({ d: curve(64, y, hub.x - 26, hub.y), delay: i * 0.28 })),
    ...rows.map((y, i) => ({ d: curve(hub.x + 26, hub.y, 296, y), delay: 1.44 + i * 0.28 })),
  ];
  return (
    <svg className="art art-beam" viewBox="0 0 360 150" aria-hidden="true">
      {beams.map((b) => (
        <g key={b.d}>
          <path className="art-line" d={b.d} />
          <path className="art-pulse" pathLength={100} d={b.d} style={delay(b.delay)} />
        </g>
      ))}
      <Tile x={30} y={13} icon="globe" />
      <Tile x={30} y={58} icon="frame" />
      <Tile x={30} y={103} icon="code" />
      <Tile x={296} y={13} icon="link" />
      <Tile x={296} y={58} icon="phone" />
      <Tile x={296} y={103} icon="eye" />
      <circle className="art-ring" cx={hub.x} cy={hub.y} r={30} />
      <svg
        className="art-hub"
        x={hub.x - 26}
        y={hub.y - 26}
        width={52}
        height={52}
        viewBox="0 0 24 24"
        fill="none"
      >
        <rect width="24" height="24" rx="5.5" fill="#1C1C1E" />
        <path d="M6.17 5.88L21.32 5.88L19.57 9.38L4.43 9.38Z" fill="#F4F4F5" />
        <path d="M5.3 10.25L15.79 10.25L14.04 13.75L3.55 13.75Z" fill="#5AA9FF" />
        <path d="M4.43 14.62L10.25 14.62L8.5 18.12L2.68 18.12Z" fill="#007AFF" />
      </svg>
    </svg>
  );
}

/** A page is a stack of layers; one lifts out at a time to be inspected. */
export function ArtLayers() {
  return (
    <svg className="art art-layers" viewBox="0 0 200 150" aria-hidden="true">
      {[3, 2, 1, 0].map((i) => {
        const y = 48 + i * 18;
        const d = delay(-(3 - i) * 1.3);
        return (
          <g key={i} className="art-slab" style={d}>
            <path
              className="side"
              d={`M48 ${y} L100 ${y + 26} L100 ${y + 32} L48 ${y + 6}Z M100 ${y + 26} L152 ${y} L152 ${y + 6} L100 ${y + 32}Z`}
            />
            <path className="face" style={d} d={`M100 ${y - 26} L152 ${y} L100 ${y + 26} L48 ${y}Z`} />
          </g>
        );
      })}
    </svg>
  );
}

const BARS = [
  [42, 30, 70],
  [42, 38, 70],
  [42, 46, 30],
  [12, 60, 110],
  [12, 68, 110],
  [12, 76, 50],
] as const;

function Win({ x, y, front = false }: { x: number; y: number; front?: boolean }) {
  return (
    <g className={front ? "art-win front" : "art-win"}>
      <rect className="frame" x={x} y={y} width={150} height={112} rx={8} />
      {[0, 1, 2].map((k) => (
        <circle key={k} className={`dot d${k}`} cx={x + 10 + k * 8} cy={y + 9} r={2.4} />
      ))}
      <rect className="page" x={x + 4} y={y + 18} width={142} height={90} rx={5} />
      <rect className="bar" x={x + 12} y={y + 28} width={22} height={22} rx={4} />
      {BARS.map(([dx, dy, w]) => (
        <rect key={`${dx}-${dy}`} className="bar" x={x + dx} y={y + dy} width={w} height={4} rx={2} />
      ))}
    </g>
  );
}

/** Each saved account is its own browser session; the one in front is the one this client uses. */
export function ArtTabs() {
  return (
    <svg className="art art-tabs" viewBox="0 0 240 150" aria-hidden="true">
      <defs>
        <filter id="art-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
      </defs>
      <Win x={14} y={40} />
      <Win x={52} y={26} />
      <ellipse className="glow" cx={160} cy={16} rx={70} ry={10} filter="url(#art-glow)" />
      <Win x={90} y={12} front />
    </svg>
  );
}
