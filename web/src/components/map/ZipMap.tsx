"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MLMap, MapLayerMouseEvent } from "maplibre-gl";
import { ArrowRight, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Eyebrow } from "@/components/site/chrome";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { displayAddr } from "@/lib/address";
import { useMeta, useZips, useZipsGeo } from "@/lib/data";
import { fixed, int, pct, usd } from "@/lib/format";
import { BLANK_STYLE } from "@/lib/geo";
import type { ZipStat } from "@/lib/types";
import { cn } from "@/lib/utils";

type Metric = "median_ratio" | "pct_flagged" | "homestead_gap_share";

/**
 * Sequential ramps, one hue each: dim → bright on the dark surface. Median ratio is sequential, not
 * diverging, because every zip's median is below 1.0 (0.79–0.98 in the real file), so a 1.0 midpoint
 * would paint the whole county one colour.
 */
const METRICS: Record<Metric, { label: string; short: string; fmt: (v: number | null) => string; stops: [number, string][]; note: string }> = {
  median_ratio: {
    label: "Median ratio",
    short: "State value ÷ our estimate, median of residential parcels",
    fmt: (v) => fixed(v, 3),
    stops: [
      [0.78, "#2a1d10"],
      [0.86, "#6b4119"],
      [0.93, "#b46d2c"],
      [1.0, "#f2a65a"],
    ],
    note: "1.00 = the state's value equals our estimate. Every zip's median sits below 1; brighter = closer to (or above) it.",
  },
  pct_flagged: {
    label: "% flagged",
    short: "Residential parcels flagged “worth a look” or “likely over-assessed”",
    fmt: (v) => pct(v),
    stops: [
      [0, "#1c1712"],
      [0.1, "#4d3016"],
      [0.25, "#9a5a22"],
      [0.45, "#f2a65a"],
    ],
    note: "Share of modelled homes with flag 1 or 2.",
  },
  homestead_gap_share: {
    label: "Homestead gap",
    short: "Owner-occupied homes with no homestead application on file (inferred)",
    fmt: (v) => pct(v),
    stops: [
      [0.2, "#0f1e29"],
      [0.35, "#245478"],
      [0.5, "#6fb3d9"],
      [0.65, "#d2edff"],
    ],
    note: "Code meanings are inferred from the state file; confirm on SDAT.",
  },
};

export function ZipMap() {
  const zips = useZips();
  const geo = useZipsGeo();
  const meta = useMeta();
  const [metric, setMetric] = useState<Metric>("median_ratio");
  const [hover, setHover] = useState<{ z: ZipStat; x: number; y: number; w: number } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const loaded = useRef(false);

  const byZip = useMemo(() => {
    const m = new Map<string, ZipStat>();
    if (zips.status === "ready") for (const z of zips.data) m.set(z.zip, z);
    return m;
  }, [zips]);

  const fc = useMemo(() => {
    if (geo.status !== "ready") return null;
    return {
      type: "FeatureCollection" as const,
      features: geo.data.features.map((f, i) => {
        const z = byZip.get(String(f.properties?.zip));
        const props: Record<string, unknown> = { ...(f.properties ?? {}) };
        return { ...f, id: i, properties: { ...props, zip: String(props.zip ?? ""), median_ratio: z?.median_ratio ?? null, pct_flagged: z?.pct_flagged ?? null, homestead_gap_share: z?.homestead_gap_share ?? null } };
      }),
    };
  }, [geo, byZip]);

  // build the map once the geometry is in
  useEffect(() => {
    if (!el.current || !fc || map.current) return;
    let disposed = false;
    (async () => {
      const ml = await import("maplibre-gl");
      if (disposed || !el.current) return;
      const bounds = new ml.LngLatBounds();
      for (const f of fc.features) {
        const g = f.geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon;
        const rings = g.type === "Polygon" ? g.coordinates : g.coordinates.flat();
        for (const r of rings) for (const c of r) bounds.extend(c as [number, number]);
      }
      const m = new ml.Map({ container: el.current, style: BLANK_STYLE, bounds, fitBoundsOptions: { padding: 30 }, attributionControl: false, dragRotate: false, pitchWithRotate: false });
      map.current = m;
      // the container can settle after the map measures it (fonts, the aside's height): keep the
      // canvas in step and re-fit once on load
      const ro = new ResizeObserver(() => m.resize());
      ro.observe(el.current);
      m.once("remove", () => ro.disconnect());
      m.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      m.addControl(new ml.AttributionControl({ compact: true, customAttribution: "ZCTA outlines: U.S. Census Bureau TIGER (public domain)" }));
      m.on("load", () => {
        m.resize();
        m.fitBounds(bounds, { padding: 30, duration: 0 });
        m.addSource("zips", { type: "geojson", data: fc });
        m.addLayer({ id: "fill", type: "fill", source: "zips", paint: { "fill-color": "#1a1b1e", "fill-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 0.95, 0.8] } });
        m.addLayer({ id: "line", type: "line", source: "zips", paint: { "line-color": "#07080a", "line-width": 1.2 } });
        m.addLayer({ id: "hi", type: "line", source: "zips", paint: { "line-color": "#ffffff", "line-width": ["case", ["boolean", ["feature-state", "sel"], false], 2.2, ["boolean", ["feature-state", "hover"], false], 1.4, 0] } });
        loaded.current = true;
        paint(m, metric);
        let hovered: number | null = null;
        m.on("mousemove", "fill", (e: MapLayerMouseEvent) => {
          const f = e.features?.[0];
          if (!f) return;
          if (hovered != null) m.setFeatureState({ source: "zips", id: hovered }, { hover: false });
          hovered = f.id as number;
          m.setFeatureState({ source: "zips", id: hovered }, { hover: true });
          m.getCanvas().style.cursor = "pointer";
          const z = byZip.get(String(f.properties?.zip));
          if (z) setHover({ z, x: e.point.x, y: e.point.y, w: m.getCanvas().clientWidth });
        });
        m.on("mouseleave", "fill", () => {
          if (hovered != null) m.setFeatureState({ source: "zips", id: hovered }, { hover: false });
          hovered = null;
          m.getCanvas().style.cursor = "";
          setHover(null);
        });
        m.on("click", "fill", (e: MapLayerMouseEvent) => {
          const zip = e.features?.[0]?.properties?.zip;
          if (zip) setSelected(String(zip));
        });
      });
    })();
    return () => {
      disposed = true;
    };
    // built once; metric/selection have their own effects
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fc]);

  useEffect(
    () => () => {
      map.current?.remove();
      map.current = null;
    },
    [],
  );

  useEffect(() => {
    if (map.current && loaded.current) paint(map.current, metric);
  }, [metric]);

  // selection: highlight + zoom
  useEffect(() => {
    const m = map.current;
    if (!m || !loaded.current || !fc) return;
    fc.features.forEach((f) => m.setFeatureState({ source: "zips", id: f.id }, { sel: f.properties?.zip === selected }));
    const f = fc.features.find((x) => x.properties?.zip === selected);
    if (!f) return;
    import("maplibre-gl").then((ml) => {
      const b = new ml.LngLatBounds();
      const g = f.geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon;
      const rings = g.type === "Polygon" ? g.coordinates : g.coordinates.flat();
      for (const r of rings) for (const c of r) b.extend(c as [number, number]);
      m.fitBounds(b, { padding: { top: 60, bottom: 60, left: 60, right: window.innerWidth >= 1024 ? 380 : 60 }, duration: 700, maxZoom: 13 });
    });
    (m.getSource("zips") as GeoJSONSource | undefined)?.setData(fc);
  }, [selected, fc]);

  const sel = selected ? byZip.get(selected) : null;
  const def = METRICS[metric];
  const ranked = useMemo(
    () =>
      zips.status === "ready"
        ? zips.data
            .filter((z) => z[metric] != null && (z.n_residential ?? 0) >= 50)
            .sort((a, b) => (b[metric] as number) - (a[metric] as number))
        : [],
    [zips, metric],
  );

  if (zips.status !== "ready" || geo.status !== "ready")
    return (
      <div role="status" className="skeleton grid h-[70vh] place-items-center text-[14px] text-ink-3">
        {zips.status === "building" || geo.status === "building" ? "The zip-code files are still being built by the data pipeline." : "Loading the county…"}
      </div>
    );

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="relative overflow-hidden rounded-[16px] border border-line bg-[#090a0c]">
        <div className="absolute left-3 top-3 z-10 max-w-[calc(100%-4.5rem)]">
          <Tabs value={metric} onValueChange={(v) => setMetric(v as Metric)}>
            <TabsList aria-label="Map metric" className="bg-page/80 backdrop-blur">
              {(Object.keys(METRICS) as Metric[]).map((k) => (
                <TabsTrigger key={k} value={k} className="px-2.5 text-[12.5px]">
                  {METRICS[k].label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
        <div ref={el} className="h-[68vh] min-h-[460px] w-full" role="region" aria-label={`Map of Prince George's County zip codes coloured by ${def.label}. The list beside the map gives the same figures.`} />
        {hover && (
          <div className="pointer-events-none absolute z-20 w-56 rounded-[10px] border border-white/10 bg-[#0e0f12]/95 p-3 text-[12px] shadow-pop backdrop-blur" style={{ left: Math.min(hover.x + 14, hover.w - 236), top: hover.y + 14 }}>
            <p className="text-[13px] font-medium text-ink">
              {hover.z.zip} · {hover.z.city ? displayAddr(hover.z.city) : ""}
            </p>
            <p className="mt-1 text-ink-3">
              {def.label}: <span className="tabular font-medium text-ink">{def.fmt(hover.z[metric])}</span>
            </p>
            <p className="text-ink-3">{int(hover.z.n_residential)} residential parcels</p>
            <p className="mt-1 text-[11px] text-ink-3">Click to zoom and see the zip&apos;s figures</p>
          </div>
        )}
        <Legend metric={metric} />
      </div>

      <aside aria-label="Zip code figures" className="flex max-h-[68vh] min-h-[460px] flex-col rounded-[16px] border border-line bg-raised">
        {sel ? (
          <div className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <Eyebrow>Zip {sel.zip}</Eyebrow>
                <h2 className="mt-1 text-[22px] font-semibold tracking-[-0.03em] text-ink">{sel.city ? displayAddr(sel.city) : sel.zip}</h2>
              </div>
              <button type="button" onClick={() => setSelected(null)} aria-label="Back to all zips" className="rounded-md p-1 text-ink-3 hover:bg-fill hover:text-ink">
                <X className="size-4" />
              </button>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-2.5">
              {(
                [
                  ["Median ratio", fixed(sel.median_ratio, 3)],
                  ["% flagged", pct(sel.pct_flagged)],
                  ["Likely over-assessed", pct(sel.pct_flag2)],
                  ["Homestead gap", pct(sel.homestead_gap_share)],
                  ["Median assessment", usd(sel.median_assessment)],
                  ["Residential parcels", int(sel.n_residential)],
                  ["Owner-occupied", int(sel.n_owner_occupied)],
                  ["All parcels", int(sel.n_parcels)],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="rounded-[10px] bg-white/[0.03] p-2.5 ring-1 ring-white/[0.06]">
                  <dt className="text-[11.5px] text-ink-3">{k}</dt>
                  <dd className="tabular mt-0.5 text-[16px] font-semibold text-ink">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-[11.5px] leading-relaxed text-ink-3">Homestead gap: inferred from the state file; confirm on SDAT. Aggregates only; no single home&apos;s status is shown anywhere.</p>
            <Link href="/#check" className="mt-5 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-ink hover:text-cool">
              Check a home in {sel.zip} <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
        ) : (
          <>
            <div className="border-b border-white/[0.06] p-5 pb-4">
              <p className="text-[14px] font-semibold text-ink">{def.label}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-3">{def.short}. Zips with at least 50 residential parcels.</p>
            </div>
            <ol className="min-h-0 flex-1 overflow-y-auto p-2">
              {ranked.map((z, i) => (
                <li key={z.zip}>
                  <button
                    type="button"
                    onClick={() => setSelected(z.zip)}
                    className="flex w-full items-center gap-3 rounded-[8px] px-3 py-2 text-left text-[13px] transition-colors hover:bg-white/[0.04]"
                  >
                    <span className="tabular w-5 text-[11px] text-ink-3">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-ink-2">
                      <span className="text-ink">{z.zip}</span> {z.city ? displayAddr(z.city) : ""}
                    </span>
                    <span className="tabular font-medium text-ink">{def.fmt(z[metric])}</span>
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
      </aside>
      {meta.status === "ready" && meta.data.vintage && <p className="text-[11.5px] text-ink-3 lg:col-span-2">Data: {meta.data.vintage}.</p>}
    </div>
  );
}

function paint(m: MLMap, metric: Metric) {
  const stops = METRICS[metric].stops.flat();
  m.setPaintProperty("fill", "fill-color", ["case", ["==", ["get", metric], null], "#1a1b1e", ["interpolate", ["linear"], ["get", metric], ...stops]]);
}

function Legend({ metric }: { metric: Metric }) {
  const d = METRICS[metric];
  const grad = `linear-gradient(90deg, ${d.stops.map(([, c], i) => `${c} ${(i / (d.stops.length - 1)) * 100}%`).join(", ")})`;
  return (
    <div className={cn("pointer-events-none absolute bottom-3 left-3 z-10 w-[min(280px,calc(100%-1.5rem))] rounded-[10px] border border-white/10 bg-page/85 p-3 backdrop-blur")}>
      <p className="text-[11.5px] font-medium text-ink-2">{d.label}</p>
      <div className="mt-2 h-2 rounded-full" style={{ background: grad }} />
      <div className="tabular mt-1 flex justify-between text-[10.5px] text-ink-3">
        <span>{d.fmt(d.stops[0][0])}</span>
        <span>{d.fmt(d.stops[d.stops.length - 1][0])}+</span>
      </div>
      <p className="mt-1.5 text-[10.5px] leading-snug text-ink-3">{d.note} Grey: not measured.</p>
    </div>
  );
}
