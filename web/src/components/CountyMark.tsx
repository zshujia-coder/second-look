// The county's silhouette, from the same traced outline as the 3D scene, with its towns as points.
// Server-only: reads public/d/outline.json at render time. Optional ZIP highlight (a GeoJSON feature).
import fs from "node:fs";
import path from "node:path";

type Outline = { ring: [number, number][]; places: { name: string; lat: number; lon: number }[] };
type Poly = number[][][];

function read(): Outline | null {
  try {
    return JSON.parse(fs.readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "d", "outline.json"), "utf8")) as Outline;
  } catch {
    return null;
  }
}

export default function CountyMark({ highlight, labels = true, className = "", title }: { highlight?: Poly[] | null; labels?: boolean; className?: string; title?: string }) {
  const o = read();
  if (!o) return null;
  const xs = o.ring.map((p) => p[0]);
  const ys = o.ring.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
  const W = 400;
  const H = Math.round((W * (y1 - y0)) / ((x1 - x0) * k));
  const px = (lon: number) => 10 + ((lon - x0) / (x1 - x0)) * (W - 20);
  const py = (lat: number) => 10 + (1 - (lat - y0) / (y1 - y0)) * (H - 20);
  const d = "M" + o.ring.map(([lon, lat]) => `${px(lon).toFixed(1)},${py(lat).toFixed(1)}`).join("L") + "Z";
  // a label that would run into an earlier one drops below its dot
  const placed: { x: number; y: number }[] = [];
  const marks = o.places.map((p) => {
    const x = px(p.lon);
    const y = py(p.lat);
    const drop = placed.some((q) => Math.abs(q.y - y) < 12 && x - q.x > -10 && x - q.x < 110);
    placed.push({ x, y });
    return { name: p.name, x, y, drop };
  });
  const hd = highlight?.map((poly) => poly.map((ring) => "M" + ring.map(([lon, lat]) => `${px(lon).toFixed(1)},${py(lat).toFixed(1)}`).join("L") + "Z").join("")).join("");
  return (
    <svg className={`county-mark ${className}`} viewBox={`0 0 ${W} ${H}`} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <clipPath id="cm-clip">
          <path d={d} />
        </clipPath>
      </defs>
      <path className="cm-land" d={d} />
      {hd && <path className="cm-zip" d={hd} clipPath="url(#cm-clip)" />}
      <path className="cm-rim" d={d} />
      {labels &&
        marks.map((p) => (
          <g key={p.name} className="cm-place">
            <circle cx={p.x} cy={p.y} r="2.2" />
            <text x={p.drop ? p.x - 4 : p.x + 6} y={p.drop ? p.y + 14 : p.y + 3}>
              {p.name}
            </text>
          </g>
        ))}
    </svg>
  );
}
