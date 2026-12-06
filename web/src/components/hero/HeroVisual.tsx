"use client";

import { ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useCounty } from "@/components/site/county";
import { VerdictBadge } from "@/components/result/parts";
import { displayAddr } from "@/lib/address";
import { loadShard, useMeta, useZips } from "@/lib/data";
import { longDate, usd, usdCompact } from "@/lib/format";
import { pickExample } from "@/lib/shard";
import { daysUntil, inferArea, taxAreas, taxOn } from "@/lib/tax";
import type { Meta, Parcel, Shard } from "@/lib/types";
import { cn } from "@/lib/utils";

const EXAMPLE_ZIP = "20740";
const MAP_W = 520;

/** Share of homes flagged "worth a look" or higher, binned. Flat fill per zip (a value-encoded scale). */
const BINS: [number, string][] = [
  [0.1, "#f6f1ec"],
  [0.15, "#f6dcc8"],
  [0.2, "#f0b892"],
  [0.3, "#e08752"],
  [Infinity, "#c2410c"],
];
const binOf = (v: number | null | undefined) => (v == null ? null : BINS.find(([hi]) => v < hi)![1]);

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** The real example (same pick as "Try a real example"), loaded after first paint. */
function useExample() {
  const [ex, setEx] = useState<{ p: Parcel; shard: Shard } | null>(null);
  useEffect(() => {
    let alive = true;
    const run = () =>
      loadShard(EXAMPLE_ZIP).then(
        (shard) => {
          const p = pickExample(shard);
          if (alive && p) setEx({ p, shard });
        },
        () => {},
      );
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const id = w.requestIdleCallback ? w.requestIdleCallback(run, { timeout: 2500 }) : window.setTimeout(run, 900);
    return () => {
      alive = false;
      if (!w.requestIdleCallback) clearTimeout(id);
    };
  }, []);
  return ex;
}

export function HeroVisual({ className }: { className?: string }) {
  const county = useCounty(MAP_W, 10);
  const zips = useZips();
  const meta = useMeta();
  const ex = useExample();
  const share = useMemo(() => {
    const m = new Map<string, number | null>();
    if (zips.status === "ready") for (const z of zips.data) m.set(z.zip, z.pct_flagged);
    return m;
  }, [zips]);

  const pin = ex?.p.lat != null && ex.p.lon != null && county ? county.project(ex.p.lon, ex.p.lat) : null;
  const deadline = meta.status === "ready" ? (meta.data.tax?.appeal?.deadline ?? null) : null;
  const days = deadline ? daysUntil(deadline) : null;

  // Leader line from the pin to the result card, measured in the live layout.
  const box = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const card = useRef<HTMLAnchorElement>(null);
  const [leader, setLeader] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  useIso(() => {
    if (!pin || !box.current || !svgRef.current || !card.current || !county) return;
    const measure = () => {
      const b = box.current!.getBoundingClientRect();
      const s = svgRef.current!.getBoundingClientRect();
      const c = card.current!.getBoundingClientRect();
      const k = s.width / county.w;
      const px = s.left - b.left + pin[0] * k;
      const py = s.top - b.top + pin[1] * k;
      const cx = Math.min(Math.max(px, c.left - b.left + 24), c.right - b.left - 24);
      setLeader({ x1: px, y1: py, x2: cx, y2: c.top - b.top });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box.current);
    return () => ro.disconnect();
  }, [pin?.[0], pin?.[1], county, ex]);

  return (
    <div className={cn("relative", className)}>
      <div className="relative overflow-hidden rounded-2xl border border-line bg-raised shadow-float">
        {/* toolbar */}
        <div className="flex h-11 items-center justify-between gap-3 border-b border-line px-4">
          <p className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-ink">
            <MapPin aria-hidden className="size-3.5 shrink-0 text-ink-3" />
            <span className="truncate">Prince George&apos;s County, by zip</span>
          </p>
          <Legend />
        </div>

        {/* canvas */}
        <div ref={box} className="bg-dots relative aspect-[5/4.4] w-full sm:aspect-[5/4.6]">
          {county ? (
            <svg ref={svgRef} viewBox={`0 0 ${county.w} ${county.h}`} className="absolute inset-y-4 left-1/2 h-[calc(100%-2rem)] w-auto -translate-x-1/2 sm:left-[58%]" role="img" aria-label="Map of Prince George's County zip codes, shaded by the share of homes our screen flags as worth a look or higher.">
              {county.zips.map((z) => (
                <path key={z.zip} d={z.d} fill={binOf(share.get(z.zip)) ?? "#f1f1f3"} stroke="#ffffff" strokeWidth={1.4} strokeLinejoin="round" />
              ))}
              {pin && (
                <g>
                  <circle cx={pin[0]} cy={pin[1]} r={14} fill="var(--color-brand)" opacity={0.14} />
                  <circle cx={pin[0]} cy={pin[1]} r={5.5} fill="var(--color-brand)" stroke="#fff" strokeWidth={2} />
                </g>
              )}
            </svg>
          ) : (
            <div className="skeleton absolute inset-8" />
          )}

          {leader && (
            <svg aria-hidden className="pointer-events-none absolute inset-0 hidden size-full overflow-visible sm:block">
              <path d={`M${leader.x1} ${leader.y1} L${leader.x1} ${leader.y1 + (leader.y2 - leader.y1) * 0.5} L${leader.x2} ${leader.y1 + (leader.y2 - leader.y1) * 0.5} L${leader.x2} ${leader.y2}`} fill="none" stroke="var(--color-brand)" strokeWidth={1.25} strokeDasharray="3 3" />
            </svg>
          )}

          {/* deadline chip */}
          {deadline && (
            <div className="absolute right-3 top-3 rounded-xl border border-line bg-raised/95 px-3 py-2 shadow-pop backdrop-blur sm:right-4 sm:top-4">
              <p className="t-meta flex items-center gap-1.5">
                <CalendarDays aria-hidden className="size-3.5" /> Appeal deadline
              </p>
              <p className="tabular mt-0.5 text-[14px] font-semibold tracking-[-0.01em] text-ink">
                {longDate(deadline)}
                {days != null && days >= 0 && <span className="ml-1.5 font-medium text-amber">{days} days left</span>}
              </p>
            </div>
          )}
        </div>

        {/* the example result card: below the map on phones, floating over it from sm up */}
        <ExampleCard ex={ex} ref={card} meta={meta.status === "ready" ? meta.data : null} city={zips.status === "ready" ? (zips.data.find((z) => z.zip === EXAMPLE_ZIP)?.city ?? null) : null} />
      </div>
    </div>
  );
}

function Legend() {
  return (
    <div className="hidden items-center gap-2 sm:flex" aria-hidden>
      <span className="t-meta">Homes flagged</span>
      <span className="t-meta tabular">&lt;10%</span>
      <span className="flex overflow-hidden rounded-sm">
        {BINS.map(([, c]) => (
          <span key={c} className="h-2 w-4" style={{ background: c }} />
        ))}
      </span>
      <span className="t-meta tabular">30%+</span>
    </div>
  );
}

function ExampleCard({ ex, ref, city, meta }: { ex: { p: Parcel; shard: Shard } | null; ref: React.Ref<HTMLAnchorElement>; city: string | null; meta: Meta | null }) {
  const p = ex?.p;
  // Same arithmetic as the result page's "Estimated excess tax" (ResultView ExcessTax), so the two always agree.
  const areas = taxAreas(meta);
  const area = p ? (inferArea(areas, p.est_excess_value, p.est_excess_tax_yr) ?? areas[0] ?? null) : null;
  const yearly = p?.est_excess_tax_yr == null ? null : area && p.est_excess_value != null ? taxOn(p.est_excess_value, area.total) : p.est_excess_tax_yr;
  const street = p ? displayAddr(p.addr.replace(/^\d+[A-Z]?\s+/, "")) : null;
  const comps = p && ex ? p.comps.map((i) => ex.shard.sales[i]?.time_adj_price).filter((x): x is number => x != null) : [];
  const med = comps.length ? [...comps].sort((a, b) => a - b)[Math.floor(comps.length / 2)] : null;
  return (
    <Link
      ref={ref}
      href={p ? `/home/${EXAMPLE_ZIP}/${p.acct}?example=1` : "/"}
      aria-disabled={!p}
      tabIndex={p ? 0 : -1}
      className={cn(
        "group relative z-10 -mt-14 mx-3 mb-3 block rounded-xl border border-line bg-raised p-4 shadow-float transition-[transform,box-shadow] duration-[var(--dur-2)] hover:-translate-y-0.5 sm:absolute sm:bottom-5 sm:left-5 sm:m-0 sm:w-[19rem]",
        !p && "pointer-events-none",
      )}
    >
      {!p ? (
        <div className="space-y-3">
          <span className="sr-only">Loading the example home</span>
          <div aria-hidden className="skeleton h-4 w-32" />
          <div aria-hidden className="skeleton h-3 w-24" />
          <div aria-hidden className="skeleton h-14 w-full" />
        </div>
      ) : (
        <>
          <span className="sr-only">Open the example home: </span>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold text-ink">{street}</p>
              <p className="t-meta">{city ? `${displayAddr(city)}, ` : ""}MD {EXAMPLE_ZIP}</p>
            </div>
            <ArrowUpRight aria-hidden className="size-4 shrink-0 text-ink-3 transition-colors group-hover:text-ink" />
          </div>
          <div className="mt-3">
            <VerdictBadge flag={p.flag} />
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3">
            <div>
              <dt className="t-meta">State&apos;s value</dt>
              <dd className="tabular text-[17px] font-semibold tracking-[-0.02em] text-ink">{usd(p.assess_cur)}</dd>
            </div>
            <div>
              <dt className="t-meta">Our estimate</dt>
              <dd className="tabular text-[17px] font-semibold tracking-[-0.02em] text-ink">{usd(p.model_value)}</dd>
            </div>
          </dl>
          <MiniRange p={p} />
          <div className="mt-3 flex items-end justify-between gap-3 border-t border-line pt-3">
            <div>
              <p className="t-meta">Est. excess tax</p>
              <p className="tabular text-[17px] font-semibold tracking-[-0.02em] text-amber">
                {yearly != null ? `$${Math.round(yearly).toLocaleString("en-US")}/yr` : "not measured"}
              </p>
            </div>
            {med != null && (
              <p className="t-meta text-right">
                {comps.length} nearby sales
                <br />
                median <span className="tabular font-medium text-ink-2">{usdCompact(med)}</span>
              </p>
            )}
          </div>
        </>
      )}
    </Link>
  );
}

/** The result page's range gauge, reduced: model interval band, model tick, state's value marker. */
function MiniRange({ p }: { p: Parcel }) {
  if (p.model_lo == null || p.model_hi == null || p.model_value == null || p.assess_cur == null) return null;
  const lo = Math.min(p.model_lo, p.assess_cur);
  const hi = Math.max(p.model_hi, p.assess_cur);
  const pad = (hi - lo) * 0.1;
  const x = (v: number) => `${((v - (lo - pad)) / (hi - lo + pad * 2)) * 100}%`;
  return (
    <div className="mt-3" aria-hidden>
      <div className="relative h-5">
        <div className="absolute inset-x-0 top-1/2 h-px bg-line" />
        <div className="absolute top-1 h-3 rounded-[3px] bg-cool-soft ring-1 ring-inset ring-cool/40" style={{ left: x(p.model_lo), width: `calc(${x(p.model_hi)} - ${x(p.model_lo)})` }} />
        <div className="absolute top-0.5 h-4 w-[2px] -translate-x-1/2 bg-cool" style={{ left: x(p.model_value) }} />
        <div className="absolute top-0 h-5 w-[2px] -translate-x-1/2 bg-amber" style={{ left: x(p.assess_cur) }} />
      </div>
      <p className="t-meta mt-1 flex justify-between">
        <span>Model range</span>
        <span className="tabular">
          {usdCompact(p.model_lo)} – {usdCompact(p.model_hi)}
        </span>
      </p>
    </div>
  );
}
