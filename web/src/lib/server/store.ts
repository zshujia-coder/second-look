// Server-only file access. Reads the same static files the browser reads, plus the scorer.
// Paths are bundled into the serverless functions via outputFileTracingIncludes (next.config.ts).
import "server-only";
import fs from "node:fs";
import path from "node:path";
import type { Features, Model } from "../scorer";
import type { IndexSeries, Shard } from "../types";

const ROOT = process.cwd();
const cache = new Map<string, unknown>();
function readJson<T>(rel: string): T {
  const hit = cache.get(rel);
  if (hit) return hit as T;
  const v = JSON.parse(fs.readFileSync(path.join(/*turbopackIgnore: true*/ ROOT, rel), "utf8")) as T;
  cache.set(rel, v);
  return v;
}

const ZIP_RE = /^\d{5}$/;
export const ACCT_RE = /^\d{11}$/;

export function shardFor(zip: string): Shard | null {
  if (!ZIP_RE.test(zip)) return null;
  const rel = path.join("public", "data", "parcels", `${zip}.json`);
  if (!fs.existsSync(path.join(/*turbopackIgnore: true*/ ROOT, rel))) return null;
  return readJson<Shard>(rel);
}

export function zipCities(): Record<string, string | null> {
  const z = readJson<{ zip: string; city: string }[]>(path.join("public", "data", "zips.json"));
  return Object.fromEntries(z.map((r) => [r.zip, r.city]));
}

export function meta(): Meta {
  return readJson<Meta>(path.join("public", "data", "meta.json"));
}

export function model(): Model {
  return readJson<Model>(path.join("scorer", "avm-a.json"));
}

export function indexSeries(): IndexSeries {
  return model().index;
}

export function features(zip: string, acct: string): Features | undefined {
  if (!ZIP_RE.test(zip)) return undefined;
  const rel = path.join("scorer", "features", `${zip}.json`);
  if (!fs.existsSync(path.join(/*turbopackIgnore: true*/ ROOT, rel))) return undefined;
  return readJson<Record<string, Features>>(rel)[acct];
}

export function mismatch(): Set<string> {
  const k = "mismatch-set";
  const hit = cache.get(k);
  if (hit) return hit as Set<string>;
  const s = new Set(readJson<string[]>(path.join("scorer", "baseline-mismatch.json")));
  cache.set(k, s);
  return s;
}

/** Locate an account when only the account number is known (scans shards; cached). */
export function zipOfAcct(acct: string): string | null {
  if (!ACCT_RE.test(acct)) return null;
  const k = "acct-index";
  let idx = cache.get(k) as Map<string, string> | undefined;
  if (!idx) {
    idx = new Map();
    const dir = path.join(/*turbopackIgnore: true*/ ROOT, "public", "data", "parcels");
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith(".json")) continue;
      const sh = shardFor(f.slice(0, 5));
      if (!sh) continue;
      const ia = sh.cols.indexOf("acct");
      for (const r of sh.rows) idx.set(r[ia] as string, sh.zip);
    }
    cache.set(k, idx);
  }
  return idx.get(acct) ?? null;
}

export interface Meta {
  generated_at: string;
  vintage: string;
  backtest: {
    test: { n: number; label: string };
    model: { mdae_log: number; within10: number; within20: number };
    baseline: { mdae_log: number; within10: number };
    flag: { precision: number; recall: number; base_rate: number; threshold_flag1: number; threshold_flag2: number; rule: string };
    interval: { nominal: number; empirical_coverage: number };
    production: { q_log: number; ref_date: string };
  };
  tax: {
    rates: { name: string; rate_per_100: number; county_rate_in_town?: number; homestead_cap_pct?: string; source_url: string; tax_year: string }[];
    est_excess_tax_assumptions?: string;
  };
  comps: { time_adjusted_to: string; window_months: number; max_km: number; rule: string };
  sdat_link: { search_url: string; how_to_search: string };
  [k: string]: unknown;
}
