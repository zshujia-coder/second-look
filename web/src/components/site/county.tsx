"use client";

import { useMemo } from "react";
import { useZips, useZipsGeo } from "@/lib/data";
import { cn } from "@/lib/utils";

/**
 * Prince George's County's real zip boundaries (Census ZCTAs from /data/zips.geojson) projected
 * to SVG. This is the site's one decorative motif: the county itself as line art. Never invented.
 */
export type CountyShape = {
  w: number;
  h: number;
  zips: { zip: string; d: string; cx: number; cy: number }[];
  project: (lon: number, lat: number) => [number, number];
};

type Ring = number[][];

function rings(f: GeoJSON.Feature): Ring[] {
  const g = f.geometry;
  if (!g) return [];
  if (g.type === "Polygon") return g.coordinates as Ring[];
  if (g.type === "MultiPolygon") return (g.coordinates as Ring[][]).flat();
  return [];
}

export function projectCounty(fc: GeoJSON.FeatureCollection, width: number, pad = 0): CountyShape {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const f of fc.features)
    for (const r of rings(f))
      for (const [x, y] of r) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
  const k = Math.cos((((minY + maxY) / 2) * Math.PI) / 180);
  const s = (width - pad * 2) / ((maxX - minX) * k);
  const h = (maxY - minY) * s + pad * 2;
  const project = (lon: number, lat: number): [number, number] => [pad + (lon - minX) * k * s, pad + (maxY - lat) * s];
  const zips = fc.features.map((f) => {
    let d = "";
    let sx = 0, sy = 0, n = 0;
    for (const r of rings(f)) {
      r.forEach(([lon, lat], i) => {
        const [x, y] = project(lon, lat);
        d += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
        sx += x;
        sy += y;
        n++;
      });
      d += "Z";
    }
    return { zip: String(f.properties?.zip ?? ""), d, cx: n ? sx / n : 0, cy: n ? sy / n : 0 };
  });
  return { w: width, h, zips, project };
}

export function useCounty(width: number, pad = 0): CountyShape | null {
  const geo = useZipsGeo();
  return useMemo(() => (geo.status === "ready" ? projectCounty(geo.data, width, pad) : null), [geo, width, pad]);
}

/** The county's zip boundaries as hairline art. Purely decorative (aria-hidden). */
export function CountyLines({ className, strokeWidth = 1, width = 600 }: { className?: string; strokeWidth?: number; width?: number }) {
  const c = useCounty(width, 2);
  if (!c) return null;
  return (
    <svg aria-hidden viewBox={`0 0 ${c.w} ${c.h}`} className={cn("block", className)} fill="none">
      {c.zips.map((z) => (
        <path key={z.zip} d={z.d} stroke="currentColor" strokeWidth={strokeWidth} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

/**
 * The county in ASCII: an ASCII choropleth. The real zip polygons are rasterised to a character grid
 * (point-in-polygon per cell); each zip's cells take a glyph by its share of homes flagged "worth a
 * look" or higher (zips.json), and zip boundaries stay blank so each zip reads as its own block.
 * Decorative (aria-hidden); the same figures are on /map in accessible form.
 */
const RAMP = ["·", ":", "-", "=", "+", "*", "#"];

export function AsciiCounty({ className, cols = 48, size = 10 }: { className?: string; cols?: number; size?: number }) {
  const geo = useZipsGeo();
  const zips = useZips();
  const text = useMemo(() => {
    if (geo.status !== "ready" || zips.status !== "ready") return null;
    const share = new Map(zips.data.map((z) => [z.zip, z.pct_flagged] as const));
    const vals = zips.data.map((z) => z.pct_flagged).filter((v): v is number => v != null).sort((a, b) => a - b);
    const glyph = (v: number | null | undefined) => {
      if (v == null || !vals.length) return "·";
      const rank = vals.findIndex((x) => x >= v) / vals.length;
      return RAMP[Math.min(RAMP.length - 1, Math.floor(rank * RAMP.length))];
    };
    const ROW = 1.67; // line-height ÷ glyph advance, for Geist Mono at leading 1.2 and tracking 0.12em
    const c = projectCounty(geo.data, cols);
    const rows = Math.round(c.h / ROW);
    const feats = geo.data.features;
    const polys = feats.map((f) => rings(f).map((r) => r.map(([lon, lat]) => c.project(lon, lat))));
    const inside = (x: number, y: number) => {
      for (let p = 0; p < polys.length; p++) {
        let hit = false;
        for (const r of polys[p])
          for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
            const [xi, yi] = r[i];
            const [xj, yj] = r[j];
            if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
          }
        if (hit) return p;
      }
      return -1;
    };
    const grid: number[][] = [];
    for (let r = 0; r < rows; r++) {
      grid.push([]);
      for (let col = 0; col < cols; col++) grid[r].push(inside(col + 0.5, (r + 0.5) * ROW));
    }
    const out: string[] = [];
    for (let r = 0; r < rows; r++) {
      let line = "";
      for (let col = 0; col < cols; col++) {
        const v = grid[r][col];
        if (v < 0) line += " ";
        else if (grid[r][col + 1] !== undefined && grid[r][col + 1] >= 0 && grid[r][col + 1] !== v) line += " ";
        else if (grid[r + 1]?.[col] !== undefined && grid[r + 1][col] >= 0 && grid[r + 1][col] !== v) line += " ";
        else line += glyph(share.get(String(feats[v].properties?.zip)));
      }
      out.push(line.replace(/\s+$/, ""));
    }
    return out.join("\n");
  }, [geo, zips, cols]);
  if (!text) return null;
  return (
    <pre aria-hidden className={cn("select-none font-mono leading-[1.2] tracking-[0.12em]", className)} style={{ fontSize: size }}>
      {text}
    </pre>
  );
}
