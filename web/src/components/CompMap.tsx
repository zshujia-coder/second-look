// The five sales placed around the home by their real coordinates, with distance rings.
// No map tiles: positions, rings and a scale bar are the whole map, so it prints and loads offline.
import type { Comp } from "@/lib/types";

export default function CompMap({ lat, lon, comps, excluded }: { lat: number; lon: number; comps: Comp[]; excluded: Set<string> }) {
  const S = 320;
  const c = S / 2;
  const kmPerLat = 110.574;
  const kmPerLon = 111.32 * Math.cos((lat * Math.PI) / 180);
  const pts = comps.map((k) => ({ ...k, dx: (k.lon - lon) * kmPerLon, dy: (k.lat - lat) * kmPerLat }));
  const maxKm = Math.max(0.3, ...pts.map((p) => Math.hypot(p.dx, p.dy)));
  const ringKm = maxKm > 1 ? [0.5, 1, 1.5] : maxKm > 0.5 ? [0.25, 0.5, 1] : [0.1, 0.25, 0.5];
  const outer = ringKm.find((r) => r >= maxKm) ?? ringKm[ringKm.length - 1];
  const scale = (S / 2 - 22) / outer;
  return (
    <figure className="compmap" style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${S} ${S}`} role="img" aria-label={`Map of the five sales around the home: ${pts.map((p) => `${p.letter} ${p.distance_km} km`).join(", ")}.`}>
        {ringKm
          .filter((r) => r <= outer)
          .map((r) => (
            <g key={r}>
              <circle cx={c} cy={c} r={r * scale} fill="none" stroke="var(--green-hair)" strokeWidth={1} />
              <text x={c + r * scale * 0.71 + 3} y={c - r * scale * 0.71 - 3} fontSize={11} fill="var(--green)">
                {r} km
              </text>
            </g>
          ))}
        <line x1={c} x2={c} y1={10} y2={S - 10} stroke="var(--green-hair)" strokeDasharray="2 4" />
        <line y1={c} y2={c} x1={10} x2={S - 10} stroke="var(--green-hair)" strokeDasharray="2 4" />
        <text x={c + 5} y={20} fontSize={11} fill="var(--green)">
          N
        </text>
        {pts.map((p) => {
          const off = excluded.has(p.letter);
          let px = c + p.dx * scale;
          let py = c - p.dy * scale;
          // a sale on the same lot or next door would sit under the home marker: nudge it out along its bearing
          const dd = Math.hypot(px - c, py - c);
          if (dd < 26) {
            const ang = dd > 0.5 ? Math.atan2(py - c, px - c) : -Math.PI / 4;
            px = c + Math.cos(ang) * 26;
            py = c + Math.sin(ang) * 26;
          }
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
        <text x={c} y={c + 26} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--green)">
          This home
        </text>
      </svg>
    </figure>
  );
}
