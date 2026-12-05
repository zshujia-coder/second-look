"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MLMap, Marker } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { BLANK_STYLE } from "@/lib/geo";
import type { Parcel, Sale } from "@/lib/types";

/**
 * The home and its comparable sales on a tile-free map: the zip's outline and the shard's own
 * parcels (faint dots) are the base layer, so nothing is fetched from a map service.
 */
export function MiniMap({
  home,
  comps,
  neighbours,
  outline,
  active,
  onActive,
}: {
  home: Parcel;
  comps: { sale: Sale; n: number }[];
  neighbours: Parcel[];
  outline: GeoJSON.Feature | null;
  active: number | null;
  onActive: (n: number | null) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const markers = useRef<Map<number, HTMLElement>>(new Map());
  const activeRef = useRef(onActive);
  useEffect(() => {
    activeRef.current = onActive;
  });

  useEffect(() => {
    if (!el.current || home.lat == null || home.lon == null) return;
    let disposed = false;
    const made: Marker[] = [];
    const dots = markers.current;
    (async () => {
      const ml = await import("maplibre-gl");
      if (disposed || !el.current) return;
      const m = new ml.Map({
        container: el.current,
        style: BLANK_STYLE,
        center: [home.lon!, home.lat!],
        zoom: 15,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        cooperativeGestures: true,
      });
      map.current = m;
      m.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      m.on("load", () => {
        if (outline) {
          m.addSource("zip", { type: "geojson", data: outline });
          m.addLayer({ id: "zip-fill", type: "fill", source: "zip", paint: { "fill-color": "#a8dcff", "fill-opacity": 0.025 } });
          m.addLayer({ id: "zip-line", type: "line", source: "zip", paint: { "line-color": "#a8dcff", "line-opacity": 0.25, "line-width": 1 } });
        }
        m.addSource("parcels", {
          type: "geojson",
          data: {
            type: "FeatureCollection",
            features: neighbours.filter((p) => p.lat != null && p.lon != null).map((p) => ({ type: "Feature", properties: { f: p.flag ?? -1 }, geometry: { type: "Point", coordinates: [p.lon!, p.lat!] } })),
          },
        });
        m.addLayer({
          id: "parcels",
          type: "circle",
          source: "parcels",
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 1, 16, 2.6],
            "circle-color": ["match", ["get", "f"], 2, "#f2a65a", 1, "#e9cf86", "#a8dcff"],
            "circle-opacity": ["match", ["get", "f"], 2, 0.5, 0.22],
          },
        });
        const pts: [number, number][] = [[home.lon!, home.lat!]];
        for (const c of comps) {
          if (c.sale.lat == null || c.sale.lon == null) continue;
          pts.push([c.sale.lon, c.sale.lat]);
          // MapLibre positions the marker element with `transform`; style an inner node instead.
          const holder = document.createElement("div");
          const dot = document.createElement("button");
          holder.appendChild(dot);
          dot.type = "button";
          dot.className = "grid size-6 place-items-center rounded-full border border-white/70 bg-[#0e0f12] font-mono text-[11px] font-semibold text-ink shadow-[0_0_0_3px_rgb(168_220_255/0.18)] transition-transform data-[active=true]:scale-125 data-[active=true]:bg-cool data-[active=true]:text-page";
          dot.textContent = String(c.n);
          dot.setAttribute("aria-label", `Comparable sale ${c.n}: ${c.sale.addr}`);
          dot.onmouseenter = () => activeRef.current(c.n);
          dot.onmouseleave = () => activeRef.current(null);
          dot.onfocus = () => activeRef.current(c.n);
          dot.onblur = () => activeRef.current(null);
          dots.set(c.n, dot);
          made.push(plain(new ml.Marker({ element: holder }).setLngLat([c.sale.lon, c.sale.lat]).addTo(m)));
        }
        const meHolder = document.createElement("div");
        const me = document.createElement("div");
        meHolder.appendChild(me);
        me.className = "relative size-4 rounded-full bg-white shadow-[0_0_0_4px_rgb(255_255_255/0.2),0_0_24px_rgb(255_255_255/0.6)]";
        me.setAttribute("aria-label", "This home");
        me.setAttribute("role", "img");
        made.push(plain(new ml.Marker({ element: meHolder }).setLngLat([home.lon!, home.lat!]).addTo(m)));
        if (pts.length > 1) {
          const lons = pts.map((p) => p[0]);
          const lats = pts.map((p) => p[1]);
          m.fitBounds(
            [
              [Math.min(...lons), Math.min(...lats)],
              [Math.max(...lons), Math.max(...lats)],
            ],
            { padding: 48, maxZoom: 16.5, duration: 0 },
          );
        }
      });
    })();
    return () => {
      disposed = true;
      made.forEach((mk) => mk.remove());
      dots.clear();
      map.current?.remove();
      map.current = null;
    };
    // the map is built once per home
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [home.acct]);

  useEffect(() => {
    for (const [n, dot] of markers.current) dot.setAttribute("data-active", String(n === active));
  }, [active]);

  return <div ref={el} className="h-full min-h-[280px] w-full overflow-hidden rounded-[12px] bg-[#090a0c]" />;
}

/**
 * MapLibre makes every marker holder a focusable "Map marker"; ours hold their own labelled button
 * (or image), so the holder would be a nested, mislabelled control. Strip it back to a plain box.
 */
function plain(mk: Marker): Marker {
  const el = mk.getElement();
  el.removeAttribute("aria-label");
  el.removeAttribute("tabindex");
  el.removeAttribute("role");
  return mk;
}
