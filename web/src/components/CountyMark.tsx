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
  // each label tries right, left, below, then above its dot, taking the first spot that clears
  // every label and dot already placed (text width estimated from the mono face at 12.5 units)
  type Box = { x0: number; y0: number; x1: number; y1: number };
  const hit = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  const dots: Box[] = o.places.map((p) => ({ x0: px(p.lon) - 3, y0: py(p.lat) - 3, x1: px(p.lon) + 3, y1: py(p.lat) + 3 }));
  const boxes: Box[] = [];
  const marks = o.places.map((p, i) => {
    const x = px(p.lon);
    const y = py(p.lat);
    const w = p.name.length * 8.3 + 2;
    const tries = [
      { tx: x + 6, ty: y + 4, a: "start" as const, b: { x0: x + 5, y0: y - 7, x1: x + 6 + w, y1: y + 7 } },
      { tx: x - 6, ty: y + 4, a: "end" as const, b: { x0: x - 6 - w, y0: y - 7, x1: x - 5, y1: y + 7 } },
      { tx: x, ty: y + 16, a: "middle" as const, b: { x0: x - w / 2, y0: y + 5, x1: x + w / 2, y1: y + 19 } },
      { tx: x, ty: y - 8, a: "middle" as const, b: { x0: x - w / 2, y0: y - 19, x1: x + w / 2, y1: y - 4 } },
    ];
    const fits = (t: (typeof tries)[number]) =>
      t.b.x0 >= 0 && t.b.x1 <= W && !boxes.some((q) => hit(q, t.b)) && !dots.some((d, j) => j !== i && hit(d, t.b));
    const t = tries.find(fits) ?? tries[0];
    boxes.push(t.b);
    return { name: p.name, x, y, tx: t.tx, ty: t.ty, a: t.a };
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
            <circle cx={p.x} cy={p.y} r="2.6" />
            <text x={p.tx} y={p.ty} textAnchor={p.a}>
              {p.name}
            </text>
          </g>
        ))}
    </svg>
  );
}
