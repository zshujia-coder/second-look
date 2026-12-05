"use client";
import { useEffect, useRef, useState } from "react";

// Every third modeled home in the county, placed by its SDAT coordinates and inked by how the
// state's value compares with Second Look's estimate. Drawn once; a short ink-in on first paint.
const INK: [string, string][] = [
  ["#5f9c84", "State value under 90% of our estimate"],
  ["#a9b8b2", "90% to 98.5%"],
  ["#e0b04a", "Worth a look: 98.5% to 107%"],
  ["#b42a1b", "Likely over-assessed: above 107%"],
];

export default function CountyField() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [info, setInfo] = useState<{ n: number; classes: Record<string, number> } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [meta, buf] = await Promise.all([
          fetch("/d/field.json").then((r) => r.json()),
          fetch("/d/field.bin").then((r) => r.arrayBuffer()),
        ]);
        if (cancelled || !ref.current) return;
        setInfo(meta);
        const cv = ref.current;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = cv.clientWidth || 480;
        const [x0, y0, x1, y1] = meta.bounds as number[];
        const midLat = ((y0 + y1) / 2) * (Math.PI / 180);
        const aspect = ((x1 - x0) * Math.cos(midLat)) / (y1 - y0);
        const h = Math.round(w / aspect);
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
        cv.style.aspectRatio = `${w} / ${h}`;
        const ctx = cv.getContext("2d");
        if (!ctx) throw new Error("no 2d");
        ctx.scale(dpr, dpr);
        const dv = new DataView(buf);
        const n = buf.byteLength / 5;
        const pad = 6;
        const sx = (w - pad * 2) / 65535;
        const sy = (h - pad * 2) / 65535;
        const r = Math.max(1.4, w / 300);
        const draw = (cls: number) => {
          ctx.fillStyle = INK[cls][0];
          ctx.globalAlpha = cls === 3 ? 1 : cls === 2 ? 0.85 : 0.6;
          for (let i = 0; i < n; i++) {
            if (dv.getUint8(i * 5 + 4) !== cls) continue;
            const x = pad + dv.getUint16(i * 5, true) * sx;
            const y = h - pad - dv.getUint16(i * 5 + 2, true) * sy;
            // the "likely over-assessed" class is the darkest, so it reads without relying on hue; drawn only
            // slightly larger, so its share on screen stays close to its true share of homes
            const rr = cls === 3 ? r * 1.15 : r;
            ctx.fillRect(x - rr / 2, y - rr / 2, rr, rr);
          }
        };
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reduce) [0, 1, 2, 3].forEach(draw);
        else [0, 1, 2, 3].forEach((c, k) => setTimeout(() => !cancelled && draw(c), 120 + k * 160));
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const pct = info ? Math.round((info.classes.high / info.n) * 1000) / 10 : null;
  return (
    <figure className="plate" style={{ margin: 0 }}>
      {failed ? (
        <p className="muted" style={{ padding: 16 }}>
          The county map couldn&rsquo;t load. It shows the same figures as the list below.
        </p>
      ) : (
        <canvas ref={ref} role="img" aria-label={`Map of Prince George's County homes colored by how the state's value compares with Second Look's estimate. ${pct ?? ""}% are flagged likely over-assessed.`} />
      )}
      <figcaption>
        Each dot is a home in Prince George&rsquo;s County ({info ? info.n.toLocaleString() : "50,000"} shown, every third modeled home), colored by the
        state&rsquo;s value divided by Second Look&rsquo;s estimate.{" "}
        {pct != null && (
          <>
            <b>{pct}%</b> are red: the state&rsquo;s value is high enough that, in past sales, homes like them were over-assessed 3 times in 4.
          </>
        )}
        <span className="legend" aria-hidden="true">
          {INK.map(([c, l]) => (
            <span key={l}>
              <i style={{ background: c }} />
              {l}
            </span>
          ))}
        </span>
      </figcaption>
    </figure>
  );
}
