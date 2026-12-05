// The five sales placed around the home by their real coordinates, with distance rings.
// No map tiles: positions, rings and a scale bar are the whole map, so it prints and loads offline.
import type { Comp } from "@/lib/types";

export default function CompMap({ lat, lon, comps, excluded }: { lat: number; lon: number; comps: Comp[]; excluded: Set<string> }) {
  const S = 320;
  const c = S / 2;
  // distances in miles
  const miPerLat = 110.574 / 1.609344;
  const miPerLon = (111.32 * Math.cos((lat * Math.PI) / 180)) / 1.609344;
  const pts = comps.map((k) => ({ ...k, dx: (k.lon - lon) * miPerLon, dy: (k.lat - lat) * miPerLat }));
  const maxMi = Math.max(0.2, ...pts.map((p) => Math.hypot(p.dx, p.dy)));
  const ringKm = maxMi > 1 ? [0.5, 1, 1.5] : maxMi > 0.5 ? [0.25, 0.5, 1] : [0.1, 0.25, 0.5];
  const outer = ringKm.find((r) => r >= maxMi) ?? ringKm[ringKm.length - 1];
  const scale = (S / 2 - 22) / outer;
  // Place pins: nudge any sale off the home marker, then fan out pins that would overlap each other
  // (sales in one new subdivision often share a geocode). Positions stay on the true bearing when they can.
  const placed: { p: (typeof pts)[number]; px: number; py: number }[] = [];
  for (const p of pts) {
    let px = c + p.dx * scale;
    let py = c - p.dy * scale;
    const dd = Math.hypot(px - c, py - c);
    if (dd < 26) {
      const ang = dd > 0.5 ? Math.atan2(py - c, px - c) : -Math.PI / 4;
      px = c + Math.cos(ang) * 26;
      py = c + Math.sin(ang) * 26;
    }
    for (let k = 0; k < 12 && placed.some((q) => Math.hypot(q.px - px, q.py - py) < 26); k++) {
      const a = (k * Math.PI) / 3;
      px += Math.cos(a) * 26;
      py += Math.sin(a) * 26;
    }
    placed.push({ p, px, py });
  }
  // ring labels go on the diagonal farthest from every pin
  const ringsShown = ringKm.filter((r) => r <= outer);
  const diag = [
    [0.71, -0.71],
    [-0.71, -0.71],
    [-0.71, 0.71],
    [0.71, 0.71],
  ];
  const ringPt = (r: number, d: number[]) => ({ x: c + r * scale * d[0], y: c + r * scale * d[1] });
  const ringDir = diag.reduce((best, d) => {
    const clear = (dd: number[]) => Math.min(99, ...ringsShown.flatMap((r) => placed.map(({ px, py }) => Math.hypot(px - ringPt(r, dd).x, py - ringPt(r, dd).y))));
    return clear(d) > clear(best) + 0.5 ? d : best;
  });
  const ringLabels = ringsShown.map((r) => ringPt(r, ringDir));
  // put "This home" on the side (below, above, left, right) farthest from every pin, so no sale covers it
  const spots = [
    { x: c, y: c + 26, a: "middle" as const, cx: c, cy: c + 22 },
    { x: c, y: c - 16, a: "middle" as const, cx: c, cy: c - 20 },
    { x: c - 14, y: c + 4, a: "end" as const, cx: c - 42, cy: c },
    { x: c + 14, y: c + 4, a: "start" as const, cx: c + 42, cy: c },
  ];
  const label = spots.reduce((best, sp) => {
    const clear = (q: (typeof spots)[number]) =>
      Math.min(99, ...placed.map(({ px, py }) => Math.hypot(px - q.cx, py - q.cy)), ...ringLabels.map((l) => Math.hypot(l.x - q.cx, l.y - q.cy) + 8));
    return clear(sp) > clear(best) + 0.5 ? sp : best;
  });
  const moved = placed.some(({ p, px, py }) => Math.hypot(px - (c + p.dx * scale), py - (c - p.dy * scale)) > 30);

  return (
    <figure className="compmap" style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${S} ${S}`} role="img" aria-label={`Map of the ${pts.length} sales around the home: ${pts.map((p) => `${p.letter} ${p.distance_km / 1.609344 < 0.05 ? "under 0.1" : (p.distance_km / 1.609344).toFixed(1)} miles`).join(", ")}.`}>
        {ringKm
          .filter((r) => r <= outer)
          .map((r) => (
            <g key={r}>
              <circle cx={c} cy={c} r={r * scale} fill="none" stroke="var(--green-hair)" strokeWidth={1} />
              <text
                x={ringPt(r, ringDir).x + (ringDir[0] > 0 ? 3 : -3)}
                y={ringPt(r, ringDir).y + (ringDir[1] > 0 ? 11 : -3)}
                textAnchor={ringDir[0] > 0 ? "start" : "end"}
                fontSize={11}
                fill="var(--green)"
                stroke="var(--paper)"
                strokeWidth={3}
                paintOrder="stroke"
              >
                {r} mi
              </text>
            </g>
          ))}
        <line x1={c} x2={c} y1={10} y2={S - 10} stroke="var(--green-hair)" strokeDasharray="2 4" />
        <line y1={c} y2={c} x1={10} x2={S - 10} stroke="var(--green-hair)" strokeDasharray="2 4" />
        <text x={c + 5} y={20} fontSize={11} fill="var(--green)">
          N
        </text>
        {placed.map(({ p, px, py }) => {
          const off = excluded.has(p.letter);
          return (
            <g key={p.letter} opacity={off ? 0.35 : 1}>
              <line x1={c} y1={c} x2={px} y2={py} stroke="var(--green-rule)" strokeWidth={1} />
              <circle cx={px} cy={py} r={12} fill={off ? "#fff" : "var(--ink)"} stroke="var(--ink)" strokeWidth={1.5} />
              <text x={px} y={py + 4} textAnchor="middle" fontSize={12} fontWeight={700} fill={off ? "var(--ink)" : "#fff"}>
                {p.letter}
              </text>
            </g>
          );
        })}
        <rect x={c - 9} y={c - 9} width={18} height={18} fill="var(--green)" stroke="#fff" strokeWidth={2} />
        <text x={label.x} y={label.y} textAnchor={label.a} fontSize={11} fontWeight={700} fill="var(--green)" stroke="var(--paper, #fbfaf6)" strokeWidth={3} paintOrder="stroke">
          This home
        </text>
      </svg>
      {moved && <figcaption className="muted" style={{ fontSize: "0.8125rem", padding: "0 var(--s3) var(--s3)" }}>Sales at almost the same spot are spread apart so each letter shows; distances in the table are exact.</figcaption>}
    </figure>
  );
}
