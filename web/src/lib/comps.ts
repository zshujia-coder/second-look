// Comparable sales: the pipeline picked them without looking at price (distance, size, age,
// recency, use). Here each sale is stated at the subject's own valuation date with the same
// repeat-sales index the model uses, so the arithmetic compares like with like.
import { dateMs, indexFactor } from "./indexSeries";
import type { Comp, IndexSeries, Parcel, Sale } from "./types";

const LETTERS = "ABCDE";

export function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const toR = (d: number) => (d * Math.PI) / 180;
  const dLat = toR(b[0] - a[0]);
  const dLon = toR(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a[0])) * Math.cos(toR(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function monthsBetween(fromIso: string, toIso: string): number {
  return (dateMs(toIso) - dateMs(fromIso)) / (30.44 * 86400000);
}

export function buildComps(p: Parcel, sales: Sale[], ix: IndexSeries): Comp[] {
  if (!p.val_date || p.lat == null || p.lon == null) return [];
  return sales.map((s, k) => {
    const f = indexFactor(ix, p.val_date as string, s.date);
    const d = haversineKm([p.lat as number, p.lon as number], [s.lat, s.lon]);
    const sqftDiff = p.sqft && s.sqft ? Math.round(((s.sqft - p.sqft) / p.sqft) * 100) : null;
    const yd = p.year_built && s.year_built ? s.year_built - p.year_built : null;
    const months = monthsBetween(p.val_date as string, s.date);
    const reasons: string[] = [];
    const mi = d / 1.609344;
    reasons.push(d < 0.15 ? "On or next to your street" : `${mi < 0.95 ? mi.toFixed(1) : mi.toFixed(1)} mi away`);
    if (sqftDiff != null) reasons.push(Math.abs(sqftDiff) <= 5 ? "About the same size" : `${Math.abs(sqftDiff)}% ${sqftDiff > 0 ? "larger" : "smaller"}`);
    if (yd != null) reasons.push(Math.abs(yd) <= 3 ? "Built the same era" : `Built ${Math.abs(yd)} years ${yd > 0 ? "later" : "earlier"}`);
    return {
      letter: LETTERS[k] ?? String(k + 1),
      addr: s.addr,
      lat: s.lat,
      lon: s.lon,
      sale_price: s.price,
      sale_date: s.date,
      price_at_val_date: Math.round((s.price * f) / 100) * 100,
      index_factor: f,
      sqft: s.sqft,
      year_built: s.year_built,
      distance_km: Math.round(d * 100) / 100,
      sqft_diff_pct: sqftDiff,
      year_diff: yd,
      months_from_val_date: Math.round(months * 10) / 10,
      reasons,
    };
  });
}

export function median(v: number[]): number | null {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export interface CompCheck {
  used: string[];
  excluded: string[];
  n: number;
  median_price_at_val_date: number | null;
  state_minus_median: number | null;
  sparse: boolean;
  note: string;
}

/**
 * The comparable-sales check: the median of the remaining comps' prices, each stated at the
 * valuation date. `tightSize` keeps only sales within ±15% of the home's living area.
 */
export function compCheck(p: Pick<Parcel, "assess_cur" | "sqft" | "model_value">, comps: Comp[], excluded: Set<string>, tightSize: boolean): CompCheck {
  const keep = comps.filter(
    (c) => !excluded.has(c.letter) && (!tightSize || (c.sqft_diff_pct != null && Math.abs(c.sqft_diff_pct) <= 15)),
  );
  const med = median(keep.map((c) => c.price_at_val_date));
  const n = keep.length;
  let note: string;
  if (comps.length === 0) note = "No recent arm's-length sales close enough to this home were found in SDAT's data. Ask the assessment office for its Area Sales Listing, which it provides before an appeal hearing.";
  else if (n === 0) note = "No sales left. Add back a sale, or loosen the size match.";
  else if (n < 3) note = `Only ${n} sale${n === 1 ? "" : "s"} left. That is too few to lean on; ask the assessment office for its sales analysis for your area.`;
  else note = `Median of ${n} nearby sales, each moved to the valuation date with the county price index.`;
  return {
    used: keep.map((c) => c.letter),
    excluded: comps.filter((c) => !keep.includes(c)).map((c) => c.letter),
    n,
    median_price_at_val_date: med == null ? null : Math.round(med),
    state_minus_median: med == null || p.assess_cur == null ? null : Math.round(p.assess_cur - med),
    sparse: n < 3,
    note,
  };
}
