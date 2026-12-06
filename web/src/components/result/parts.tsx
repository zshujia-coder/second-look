"use client";

import { ArrowDownUp, Check, Copy } from "lucide-react";
import { useMemo, useState } from "react";
import { Slider } from "@/components/ui/slider";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { displayAddr } from "@/lib/address";
import { int, shortDate, usd, usdCompact } from "@/lib/format";
import { km } from "@/lib/geo";
import { taxDifference, whatIfBounds, type TaxArea } from "@/lib/tax";
import type { Parcel, Sale } from "@/lib/types";
import { cn } from "@/lib/utils";
import { VERDICT, verdictKey } from "@/lib/verdict";

/* ------------------------------ verdict badge ------------------------------ */

export function VerdictBadge({ flag, size = "md" }: { flag: Parcel["flag"]; size?: "md" | "lg" }) {
  const v = VERDICT[verdictKey(flag)];
  const tone = {
    amber: "border-amber/25 bg-amber-soft text-amber-2",
    flare: "border-flare/25 bg-flare-soft text-flare",
    cool: "border-cool/25 bg-cool-soft text-cool-2",
    neutral: "border-line-2 bg-fill text-ink-2",
  }[v.tone];
  return (
    <span className={cn("inline-flex items-center gap-2 rounded-full border font-medium", size === "lg" ? "px-3 py-1 text-[14px]" : "px-2.5 py-0.5 text-[12.5px]", tone)}>
      <span aria-hidden className={cn("rounded-full bg-current", size === "lg" ? "size-2" : "size-1.5")} />
      {v.label}
    </span>
  );
}

/* ------------------------------ range gauge ------------------------------ */

/**
 * One horizontal value axis: the model's interval as a band, the model estimate as a tick, the
 * state's value as the marker, and the comps' time-adjusted prices as dots underneath.
 */
export function RangeGauge({ p, comps, nominal, worth }: { p: Parcel; comps: Sale[]; nominal: number | null; worth?: number | null }) {
  const vals = [p.assess_cur, p.model_lo, p.model_hi, p.model_value, worth ?? null, ...comps.map((c) => c.time_adj_price)].filter((x): x is number => x != null);
  if (!vals.length || p.assess_cur == null || p.model_value == null || p.model_lo == null || p.model_hi == null) return null;
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const pad = (hi - lo) * 0.12 || hi * 0.1;
  const a = lo - pad;
  const b = hi + pad;
  const x = (v: number) => `${((v - a) / (b - a)) * 100}%`;
  const above = p.assess_cur > p.model_hi;
  const label = `State value ${usd(p.assess_cur)}; model estimate ${usd(p.model_value)} with ${nominal != null ? Math.round(nominal * 100) + "%" : ""} range ${usd(p.model_lo)} to ${usd(p.model_hi)}.`;
  return (
    <div className="select-none" role="img" aria-label={label}>
      <div className="relative h-[104px]">
        {/* axis */}
        <div className="absolute inset-x-0 top-[58px] h-px bg-line-2" />
        {/* interval band */}
        <div className="absolute top-[46px] h-6 rounded-[6px] bg-cool-soft ring-1 ring-inset ring-cool/40" style={{ left: x(p.model_lo), width: `calc(${x(p.model_hi)} - ${x(p.model_lo)})` }} />
        <span className="tabular absolute top-[76px] -translate-x-1/2 whitespace-nowrap text-[11px] text-ink-3" style={{ left: x(p.model_lo) }}>
          {usdCompact(p.model_lo)}
        </span>
        <span className="tabular absolute top-[76px] -translate-x-1/2 whitespace-nowrap text-[11px] text-ink-3" style={{ left: x(p.model_hi) }}>
          {usdCompact(p.model_hi)}
        </span>
        {/* model tick */}
        <div className="absolute top-[40px] h-9 w-[2px] -translate-x-1/2 rounded bg-cool" style={{ left: x(p.model_value) }} />
        {/* state's value marker */}
        <div className="absolute top-0 -translate-x-1/2 text-center" style={{ left: x(p.assess_cur) }}>
          <span className={cn("tabular block whitespace-nowrap rounded-md px-1.5 py-0.5 text-[12px] font-semibold", above ? "bg-amber text-white" : "bg-ink text-white")}>{usdCompact(p.assess_cur)}</span>
          <span aria-hidden className={cn("mx-auto mt-1 block h-[38px] w-[2px]", above ? "bg-amber" : "bg-ink")} />
        </div>
        {worth != null && (
          <div className="absolute top-[52px] size-3 -translate-x-1/2 rotate-45 border-2 border-brand bg-raised transition-[left] duration-150" style={{ left: x(worth) }} />
        )}
        {/* comps */}
        {comps.map((c, i) =>
          c.time_adj_price == null ? null : (
            <span key={i} className="absolute top-[94px] size-2 -translate-x-1/2 rounded-full bg-ink-3 ring-2 ring-raised" style={{ left: x(c.time_adj_price) }} />
          ),
        )}
      </div>
      <figcaption className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[12px] text-ink-3">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className={cn("h-3 w-[2px]", above ? "bg-amber" : "bg-ink")} /> State&apos;s value
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-3 w-[2px] bg-cool" /> Model estimate
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-2.5 w-4 rounded-sm bg-cool-soft ring-1 ring-cool/40" /> {nominal != null ? `${Math.round(nominal * 100)}% range` : "Model range"}
        </span>
        {comps.length > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="size-2 rounded-full bg-ink-3" /> Comparable sales (adjusted)
          </span>
        )}
        {worth != null && (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="size-2 rotate-45 border-[1.5px] border-brand" /> Your what-if
          </span>
        )}
      </figcaption>
    </div>
  );
}

/* ------------------------------ what-if ------------------------------ */

export function WhatIf({ p, area, worth, setWorth, comps }: { p: Parcel; area: TaxArea | null; worth: number; setWorth: (v: number) => void; comps: Sale[] }) {
  const assess = p.assess_cur!;
  const b = whatIfBounds(assess, p.model_value);
  const diff = area ? taxDifference(assess, worth, area.total) : null;
  const gap = assess - worth;
  const compMedian = useMemo(() => {
    const v = comps.map((c) => c.time_adj_price).filter((x): x is number => x != null).sort((x, y) => x - y);
    if (!v.length) return null;
    const m = Math.floor(v.length / 2);
    return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
  }, [comps]);
  const presets: [string, number | null][] = [
    ["Model estimate", p.model_value],
    ["Bottom of range", p.model_lo],
    ["Median comparable", compMedian != null ? Math.round(compMedian / 100) * 100 : null],
    ["State's value", assess],
  ];
  const clamp = (v: number) => Math.min(b.max, Math.max(b.min, v));
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label htmlFor="whatif-input" className="text-[14px] text-ink-2">
          If my home is really worth
        </label>
        <div className="flex items-center gap-2">
          <span className="text-[13px] text-ink-3">$</span>
          <input
            id="whatif-input"
            type="number"
            inputMode="numeric"
            min={b.min}
            max={b.max}
            step={b.step}
            value={worth}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) setWorth(clamp(v));
            }}
            className="tabular h-10 w-[9.5rem] rounded-lg border border-line-2 bg-raised px-3 text-right text-[20px] font-semibold tracking-[-0.02em] text-ink shadow-card focus:border-brand focus:outline-none focus:ring-[3px] focus:ring-brand/15"
          />
        </div>
      </div>
      <Slider
        className="mt-5 [&_[data-slot=slider-range]]:bg-brand [&_[data-slot=slider-thumb]]:border-brand [&_[data-slot=slider-track]]:bg-deep [&_[data-slot=slider-thumb]]:size-5 [&_[data-slot=slider-track]]:h-1.5"
        min={b.min}
        max={b.max}
        step={b.step}
        value={[worth]}
        onValueChange={(v) => setWorth(Array.isArray(v) ? v[0] : (v as number))}
        thumbProps={{ "aria-label": "If my home is really worth", getAriaValueText: (formatted: string, v: number) => usd(v) }}
      />
      <div className="tabular mt-2 flex justify-between text-[11px] text-ink-3">
        <span>{usdCompact(b.min)}</span>
        <span>{usdCompact(b.max)}</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {presets.map(([label, v]) =>
          v == null ? null : (
            <button
              key={label}
              type="button"
              onClick={() => setWorth(clamp(v))}
              aria-pressed={worth === clamp(v)}
              className="rounded-md border border-line-2 bg-raised px-2.5 py-1 text-[12.5px] text-ink-2 shadow-card transition-colors hover:border-ink-3 hover:text-ink aria-pressed:border-brand/40 aria-pressed:bg-brand-soft aria-pressed:text-brand"
            >
              {label} · {usdCompact(v)}
            </button>
          ),
        )}
      </div>
      <div aria-live="polite" className="mt-6 rounded-lg border border-line bg-fill p-4">
        {gap > 0 ? (
          <p className="text-[14.5px] leading-relaxed text-ink-2">
            The state&apos;s value would be <span className="tabular font-semibold text-ink">{usd(gap)}</span> too high, costing you{" "}
            <span className="tabular font-semibold text-amber-2">{diff != null ? `at least ${usd(diff)}` : "an amount we can't compute without a tax rate"}</span> a year
            {area ? ` at ${area.name}'s rate of $${area.total.toFixed(3)} per $100` : ""}.
          </p>
        ) : gap < 0 ? (
          <p className="text-[14.5px] leading-relaxed text-ink-2">
            The state&apos;s value would be <span className="tabular font-semibold text-ink">{usd(-gap)}</span> below that. An appeal would not lower your tax; it could only confirm or raise the value.
          </p>
        ) : (
          <p className="text-[14.5px] text-ink-2">That is exactly the state&apos;s value: no difference.</p>
        )}
      </div>
    </div>
  );
}

/* ------------------------------ comps table ------------------------------ */

type SortKey = "n" | "date" | "price" | "adj" | "sqft" | "year" | "dist";

export function CompsTable({ home, comps, active, onActive }: { home: Parcel; comps: { sale: Sale; n: number }[]; active: number | null; onActive: (n: number | null) => void }) {
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: "n", dir: 1 });
  const rows = useMemo(() => {
    const val = (c: { sale: Sale; n: number }): number | string | null => {
      const s = c.sale;
      switch (sort.k) {
        case "n":
          return c.n;
        case "date":
          return s.date;
        case "price":
          return s.price;
        case "adj":
          return s.time_adj_price;
        case "sqft":
          return s.sqft;
        case "year":
          return s.year_built;
        case "dist":
          return home.lat != null && home.lon != null && s.lat != null && s.lon != null ? km(home.lat, home.lon, s.lat, s.lon) : null;
      }
    };
    return [...comps].sort((a, b) => {
      const x = val(a);
      const y = val(b);
      if (x == null) return 1;
      if (y == null) return -1;
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
    });
  }, [comps, sort, home]);
  return (
    <div className="-mx-1 overflow-x-auto">
      <Table className="min-w-[640px] text-[13px]">
        <TableHeader>
          <TableRow className="border-line hover:bg-transparent">
            <Th sort={sort} setSort={setSort} k="n">#</Th>
            <TableHead className="h-9 px-2 text-[11.5px] font-medium text-ink-3">Address</TableHead>
            <Th sort={sort} setSort={setSort} k="date">Sold</Th>
            <Th sort={sort} setSort={setSort} k="price" right>
              Price
            </Th>
            <Th sort={sort} setSort={setSort} k="adj" right>
              Adjusted
            </Th>
            <Th sort={sort} setSort={setSort} k="sqft" right>
              Sq ft
            </Th>
            <Th sort={sort} setSort={setSort} k="year" right>
              Built
            </Th>
            <Th sort={sort} setSort={setSort} k="dist" right>
              Distance
            </Th>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ sale: s, n }) => {
            const d = home.lat != null && home.lon != null && s.lat != null && s.lon != null ? km(home.lat, home.lon, s.lat, s.lon) : null;
            return (
              <TableRow
                key={n}
                data-active={active === n || undefined}
                onMouseEnter={() => onActive(n)}
                onMouseLeave={() => onActive(null)}
                className="border-line data-active:bg-brand-soft"
              >
                <TableCell className="px-2">
                  <span className={cn("tabular grid size-6 place-items-center rounded-full border-[1.5px] text-[11px] font-semibold", active === n ? "border-brand bg-brand text-white" : "border-ink text-ink")}>{n}</span>
                </TableCell>
                <TableCell className="px-2 text-ink">{displayAddr(s.addr)}</TableCell>
                <TableCell className="px-2 text-ink-2">{shortDate(s.date)}</TableCell>
                <TableCell className="tabular px-2 text-right text-ink-2">{usd(s.price)}</TableCell>
                <TableCell className="tabular px-2 text-right font-medium text-ink">{usd(s.time_adj_price)}</TableCell>
                <TableCell className="tabular px-2 text-right text-ink-2">
                  {int(s.sqft)}
                  {home.sqft != null && s.sqft != null && <span className="ml-1 text-[11px] text-ink-3">({s.sqft >= home.sqft ? "+" : "−"}{int(Math.abs(s.sqft - home.sqft))})</span>}
                </TableCell>
                <TableCell className="tabular px-2 text-right text-ink-2">{s.year_built ?? "—"}</TableCell>
                <TableCell className="tabular px-2 text-right text-ink-2">{d == null ? "—" : `${d.toFixed(2)} km`}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

/* ------------------------------ copy button ------------------------------ */

export function CopyButton({ text, label, className }: { text: string; label: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        } catch {
          setDone(false);
        }
      }}
      className={cn("inline-flex items-center gap-1.5 rounded-md border border-line-2 bg-raised px-2.5 py-1.5 text-[12.5px] shadow-card text-ink-2 transition-colors hover:border-ink-3 hover:text-ink", className)}
    >
      {done ? <Check aria-hidden className="size-3.5 text-ok" /> : <Copy aria-hidden className="size-3.5" />}
      <span aria-live="polite">{done ? "Copied" : label}</span>
    </button>
  );
}

type Sort = { k: SortKey; dir: 1 | -1 };
function Th({ k, children, right, sort, setSort }: { k: SortKey; children: React.ReactNode; right?: boolean; sort: Sort; setSort: React.Dispatch<React.SetStateAction<Sort>> }) {
  return (
    <TableHead aria-sort={sort.k === k ? (sort.dir === 1 ? "ascending" : "descending") : "none"} className={cn("h-9 px-2 text-[11.5px] font-medium text-ink-3", right && "text-right")}>
      <button type="button" onClick={() => setSort((s) => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : 1 }))} className={cn("inline-flex items-center gap-1 rounded hover:text-ink", right && "flex-row-reverse")}>
        {children}
        <ArrowDownUp aria-hidden className={cn("size-3", sort.k === k ? "text-brand" : "opacity-40")} />
      </button>
    </TableHead>
  );
}
