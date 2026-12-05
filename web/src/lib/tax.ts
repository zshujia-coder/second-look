import type { Meta, N } from "./types";

/**
 * Tax math. Maryland property tax = assessment / 100 × rate per $100 of assessment, summed over
 * the taxing bodies that apply. We use only the rates the pipeline shipped in meta.tax.rates
 * (each with its source); a missing rate means the tax figure is "not measured", never guessed.
 */

export interface RateLine {
  name: string;
  rate: number;
  source_url: string;
}

export function rateLines(meta: Meta | null): RateLine[] {
  return (meta?.tax?.rates ?? []).filter((r) => r.rate_per_100 != null && Number.isFinite(r.rate_per_100)).map((r) => ({ name: r.name, rate: r.rate_per_100 as number, source_url: r.source_url }));
}

/** Combined rate per $100 of assessed value, or null when the pipeline shipped none. */
export function totalRate(meta: Meta | null): N {
  const lines = rateLines(meta);
  if (!lines.length) return null;
  return Math.round(lines.reduce((s, r) => s + r.rate, 0) * 1e6) / 1e6;
}

/** Yearly tax on an assessed amount at a rate per $100. */
export function taxOn(amount: number, ratePer100: number): number {
  return (amount / 100) * ratePer100;
}

/**
 * The yearly tax difference if the home is really worth `worth`, against an assessment of
 * `assessment`. Positive = paying more than a fair assessment would cost; negative = paying less.
 */
export function taxDifference(assessment: number, worth: number, ratePer100: number): number {
  return taxOn(assessment - worth, ratePer100);
}

/** The excess only (never negative): what an appeal could save if the value were `worth`. */
export function excessTax(assessment: number, worth: number, ratePer100: number): number {
  return Math.max(0, taxDifference(assessment, worth, ratePer100));
}

/** Slider bounds for the what-if: from 60% of the lower of model/assessment to 130% of the higher, rounded to $5k. */
export function whatIfBounds(assessment: number, model: number | null): { min: number; max: number; step: number } {
  const lo = Math.min(assessment, model ?? assessment);
  const hi = Math.max(assessment, model ?? assessment);
  const step = 1000;
  const r = (x: number, f: (n: number) => number) => f(x / 5000) * 5000;
  return { min: Math.max(5000, r(lo * 0.6, Math.floor)), max: r(hi * 1.3, Math.ceil), step };
}

/** Days from `today` (local midnight) to an ISO date; negative once it has passed. */
export function daysUntil(iso: string, today: Date = new Date()): number | null {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const target = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target - now) / 86_400_000);
}

/* ------------------------------------------------------------------ *
 * Taxing areas. PG County charges a lower county rate inside some towns, and the towns add their
 * own rate, so the combined rate depends on where the home is. The shard has no town column, so
 * we infer the area from the pipeline's own est_excess_tax_yr / est_excess_value (which it computed
 * with the right town), and otherwise let the owner pick it.
 * ------------------------------------------------------------------ */

export interface TaxArea {
  id: string;
  name: string;
  /** Combined county + state + town rate per $100. */
  total: number;
  parts: { name: string; rate: number }[];
  source_url: string;
}

const isState = (name: string) => /state of maryland/i.test(name);
const isCounty = (name: string) => /prince george/i.test(name);

export function taxAreas(meta: Meta | null): TaxArea[] {
  const rates = meta?.tax?.rates ?? [];
  const state = rates.find((r) => isState(r.name));
  const county = rates.find((r) => isCounty(r.name));
  if (!state?.rate_per_100 || !county?.rate_per_100) return [];
  const round = (x: number) => Math.round(x * 1e6) / 1e6;
  const areas: TaxArea[] = [
    {
      id: "unincorporated",
      name: "Unincorporated PG County",
      total: round(county.rate_per_100 + state.rate_per_100),
      parts: [
        { name: "County", rate: county.rate_per_100 },
        { name: "State", rate: state.rate_per_100 },
      ],
      source_url: county.source_url,
    },
  ];
  for (const r of rates) {
    if (isState(r.name) || isCounty(r.name) || r.rate_per_100 == null || r.county_rate_in_town == null) continue;
    areas.push({
      id: r.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      name: r.name,
      total: round(r.county_rate_in_town + state.rate_per_100 + r.rate_per_100),
      parts: [
        { name: "County (in town)", rate: r.county_rate_in_town },
        { name: "State", rate: state.rate_per_100 },
        { name: r.name, rate: r.rate_per_100 },
      ],
      source_url: r.source_url,
    });
  }
  return areas;
}

/**
 * The area whose combined rate reproduces the pipeline's own excess-tax figure. The pipeline
 * computes on the unrounded model value (the shard rounds it to $100) and rounds the tax to whole
 * dollars, so the implied rate can be off by up to about $1.10 / excess × 100. A match is accepted
 * only when every area within that error has the same combined rate (then the rate is known even
 * if the town is not).
 */
export const INFER_SLACK_USD = 1.5;

export function inferArea(areas: TaxArea[], excessValue: number | null, excessTax: number | null): TaxArea | null {
  if (!areas.length || excessValue == null || excessTax == null || excessValue <= 0 || excessTax <= 0) return null;
  const implied = (excessTax / excessValue) * 100;
  const tol = (INFER_SLACK_USD / excessValue) * 100;
  const hits = areas.filter((a) => Math.abs(a.total - implied) <= tol).sort((a, b) => Math.abs(a.total - implied) - Math.abs(b.total - implied));
  if (!hits.length) return null;
  return hits.every((h) => Math.abs(h.total - hits[0].total) < 1e-6) ? hits[0] : null;
}
