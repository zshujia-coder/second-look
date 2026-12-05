import type { Flag, N, Parcel, Sale, Shard } from "./types";

/** Columns the result view cannot work without. The rest degrade to null. */
export const REQUIRED_PARCEL_COLS = ["acct", "addr"] as const;
export const REQUIRED_SALE_COLS = ["addr", "price"] as const;

export class ShardError extends Error {}

const num = (v: unknown): N => {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};
const str = (v: unknown): string | null => (v == null || v === "" ? null : String(v));

function indexer(cols: unknown, required: readonly string[], what: string) {
  if (!Array.isArray(cols)) throw new ShardError(`${what}: column list missing`);
  const idx = new Map<string, number>();
  cols.forEach((c, i) => idx.set(String(c), i));
  for (const r of required) if (!idx.has(r)) throw new ShardError(`${what}: required column "${r}" missing`);
  return (row: unknown[], name: string): unknown => {
    const i = idx.get(name);
    return i == null ? null : row[i];
  };
}

/**
 * Turns the columnar `parcels/<zip>.json` into objects, matching columns by NAME (never by
 * position) so a reordered or extended contract still parses.
 */
export function parseShard(raw: unknown): Shard {
  if (!raw || typeof raw !== "object") throw new ShardError("shard is not an object");
  const r = raw as Record<string, unknown>;
  const zip = str(r.zip);
  if (!zip || !/^\d{5}$/.test(zip)) throw new ShardError("shard zip missing or malformed");
  if (!Array.isArray(r.rows)) throw new ShardError("shard rows missing");

  const sales: Sale[] = [];
  if (Array.isArray(r.sales) && r.sales.length) {
    const s = indexer(r.sales_cols, REQUIRED_SALE_COLS, "sales");
    (r.sales as unknown[][]).forEach((row, index) => {
      sales.push({
        index,
        addr: String(s(row, "addr") ?? ""),
        lat: num(s(row, "lat")),
        lon: num(s(row, "lon")),
        price: num(s(row, "price")),
        date: str(s(row, "date")),
        sqft: num(s(row, "sqft")),
        year_built: num(s(row, "year_built")),
        assess_at_sale: num(s(row, "assess_at_sale")),
        time_adj_price: num(s(row, "time_adj_price")),
      });
    });
  }

  const p = indexer(r.cols, REQUIRED_PARCEL_COLS, "parcels");
  const parcels: Parcel[] = (r.rows as unknown[][]).map((row) => {
    const flag = num(p(row, "flag"));
    const compsRaw = p(row, "comps");
    const comps = Array.isArray(compsRaw) ? compsRaw.map(Number).filter((i) => Number.isInteger(i) && i >= 0 && i < sales.length) : [];
    return {
      acct: String(p(row, "acct")),
      addr: String(p(row, "addr") ?? ""),
      lat: num(p(row, "lat")),
      lon: num(p(row, "lon")),
      use: str(p(row, "use")),
      year_built: num(p(row, "year_built")),
      sqft: num(p(row, "sqft")),
      land_sqft: num(p(row, "land_sqft")),
      dwelling: str(p(row, "dwelling")),
      grade: str(p(row, "grade")),
      assess_cur: num(p(row, "assess_cur")),
      assess_prior: num(p(row, "assess_prior")),
      model_value: num(p(row, "model_value")),
      model_lo: num(p(row, "model_lo")),
      model_hi: num(p(row, "model_hi")),
      ratio: num(p(row, "ratio")),
      flag: flag === 0 || flag === 1 || flag === 2 ? (flag as Flag) : null,
      est_excess_value: num(p(row, "est_excess_value")),
      est_excess_tax_yr: num(p(row, "est_excess_tax_yr")),
      last_sale_price: num(p(row, "last_sale_price")),
      last_sale_date: str(p(row, "last_sale_date")),
      comps,
      sdat_url: str(p(row, "sdat_url")),
      val_date: str(p(row, "val_date")),
    };
  });

  return { zip, parcels, sales };
}

/** A parcel the model valued (residential, with an estimate and an assessment). */
export const isModelled = (p: Parcel) => p.model_value != null && p.assess_cur != null;

/**
 * A home's own recent arm's-length sale at or above its assessment is strong evidence the
 * assessment is fair, whatever the model says. The result view states it; the example picker
 * skips such homes.
 */
export function ownSaleSupportsAssessment(p: Parcel): boolean {
  if (p.last_sale_price == null || p.assess_cur == null || !p.last_sale_date) return false;
  const y = Number(p.last_sale_date.slice(0, 4));
  return y >= 2023 && p.last_sale_price >= p.assess_cur;
}

/** Median relative size gap between a home and its comps (|comp sqft − home sqft| / home sqft), or null. */
export function compSizeGap(p: Parcel, sales: Sale[]): number | null {
  if (p.sqft == null || p.sqft <= 0) return null;
  const gaps = p.comps
    .map((i) => sales[i]?.sqft)
    .filter((x): x is number => x != null && x > 0)
    .map((x) => Math.abs(x - p.sqft!) / p.sqft!)
    .sort((a, b) => a - b);
  if (!gaps.length) return null;
  const m = Math.floor(gaps.length / 2);
  return gaps.length % 2 ? gaps[m] : (gaps[m - 1] + gaps[m]) / 2;
}

/**
 * Picks the "Try a real example" parcel from the data at runtime, preferring a TYPICAL flagged
 * case over an extreme one: a flag-2 home whose assessment is above the model's whole interval,
 * whose own recent sale does not contradict the flag, with at least three comps of similar size
 * (median gap ≤ 20%) and a ratio no more than 1.3. Among those, the closest comps win, then the
 * account number, so the choice is stable. Never hard-coded.
 */
export function pickExample(shard: Shard): Parcel | null {
  const base = (p: Parcel) => isModelled(p) && p.comps.length >= 3 && !ownSaleSupportsAssessment(p);
  const above = (p: Parcel) => p.model_hi != null && p.assess_cur != null && p.assess_cur > p.model_hi;
  const typical = (p: Parcel) => p.ratio != null && p.ratio <= 1.3 && (compSizeGap(p, shard.sales) ?? 1) <= 0.2;
  const tiers = [
    (p: Parcel) => p.flag === 2 && base(p) && above(p) && typical(p),
    (p: Parcel) => p.flag === 2 && base(p) && typical(p),
    (p: Parcel) => p.flag === 2 && base(p),
    (p: Parcel) => p.flag === 1 && base(p),
  ];
  for (const t of tiers) {
    const pool = shard.parcels.filter(t);
    if (pool.length)
      return [...pool].sort((a, b) => (compSizeGap(a, shard.sales) ?? 1) - (compSizeGap(b, shard.sales) ?? 1) || a.acct.localeCompare(b.acct))[0];
  }
  return null;
}
