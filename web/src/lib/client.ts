"use client";
// Browser data access: the small static files under /d (built by scripts/build-data.mjs).
import { bucketOf, looksOutside, matchStreets, needsUnit, parseQuery, pickAddresses, streetOf, unitMatches, type StreetRow } from "./address";
import type { Shard } from "./types";

let streetsP: Promise<StreetRow[]> | null = null;
let manifestP: Promise<{ buckets: Record<string, number>; cities: Record<string, string | null> }> | null = null;
const bucketCache = new Map<string, Promise<Shard>>();

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return (await r.json()) as T;
}
export function loadStreets() {
  streetsP ??= getJson<{ rows: StreetRow[] }>("/data/streets.json").then((d) => d.rows).catch((e) => {
    streetsP = null;
    throw e;
  });
  return streetsP;
}
export function loadManifest() {
  manifestP ??= getJson<{ buckets: Record<string, number>; cities: Record<string, string | null> }>("/d/manifest.json").catch((e) => {
    manifestP = null;
    throw e;
  });
  return manifestP;
}
function loadBucket(zip: string, b: number) {
  const k = `${zip}/${b}`;
  if (!bucketCache.has(k)) {
    const p = getJson<Shard>(`/d/p/${zip}/${b}.json`);
    p.catch(() => bucketCache.delete(k));
    bucketCache.set(k, p);
  }
  return bucketCache.get(k)!;
}

export interface Candidate {
  acct: string;
  addr: string;
  zip: string;
  city: string | null;
  use: string | null;
  modeled: boolean;
}
export type SearchResult =
  | { kind: "homes"; items: Candidate[]; askUnit?: boolean; street?: { street: string; zip: string; n: number } }
  | { kind: "streets"; items: { street: string; zip: string; city: string | null; n: number }[]; numberMissing?: string }
  | { kind: "none"; reason: "no_street" | "no_number" | "outside" };

export async function searchAddress(q: string, signal?: AbortSignal): Promise<SearchResult> {
  // an SDAT account number: the browser has no account index, so ask the server (only the number is sent)
  const digits = q.replace(/[\s-]/g, "");
  if (/^\d{11}$/.test(digits)) {
    const r = (await fetch(`/api/search?q=${digits}`, { signal }).then((x) => x.json())) as { candidates?: { acct: string; addr: string; zip: string; city: string | null; use: string | null }[] };
    const c = r.candidates ?? [];
    return c.length ? { kind: "homes", items: c.map((x) => ({ ...x, modeled: true })) } : { kind: "none", reason: "no_street" };
  }
  const [streets, man] = await Promise.all([loadStreets(), loadManifest()]);
  const pq = parseQuery(q);
  if ((pq.zip && !man.buckets[pq.zip]) || looksOutside(pq)) return { kind: "none", reason: "outside" };
  const hits = matchStreets(streets, pq, 8);
  if (!hits.length) return { kind: "none", reason: "no_street" };
  // a street picked from the list (street + ZIP, no number): list that street's homes in house-number order, so the next click
  // opens a home instead of returning the same street again (the dead end the owner hit, 2026-12-06)
  if (!pq.number && pq.zip && hits.length >= 1 && hits[0].zip === pq.zip) {
    const h = hits[0], n = man.buckets[h.zip];
    if (n) {
      const sh = await loadBucket(h.zip, bucketOf(h.street, n));
      const ia = sh.cols.indexOf("acct"), ad = sh.cols.indexOf("addr"), iu = sh.cols.indexOf("use"), im = sh.cols.indexOf("model_value");
      const num = (a: string) => Number((a.match(/^\s*(\d+)/) || [])[1] ?? Infinity);
      const rows = sh.rows
        .filter((r) => streetOf(r[ad] as string) === h.street && /^\s*\d/.test(String(r[ad])))
        .map((r) => ({ acct: r[ia] as string, addr: r[ad] as string, zip: h.zip, use: r[iu] as string | null, modeled: r[im] != null, city: man.cities[h.zip] ?? null }))
        .sort((a, b) => num(a.addr) - num(b.addr) || a.addr.localeCompare(b.addr));
      if (rows.length) return { kind: "homes", items: rows.slice(0, 200), street: { street: h.street, zip: h.zip, n: rows.length } };
    }
  }
  if (!pq.number) return { kind: "streets", items: hits.map((h) => ({ street: h.street, zip: h.zip, city: man.cities[h.zip] ?? null, n: h.n })) };
  const out: Candidate[] = [];
  // with a unit, look on every matching street (a building's units can sit in more than one ZIP file)
  for (const h of hits.slice(0, pq.unit ? 8 : 5)) {
    const n = man.buckets[h.zip];
    if (!n) continue;
    const sh = await loadBucket(h.zip, bucketOf(h.street, n));
    const ia = sh.cols.indexOf("acct"), ad = sh.cols.indexOf("addr"), iu = sh.cols.indexOf("use"), im = sh.cols.indexOf("model_value");
    const rows = sh.rows
      .filter((r) => streetOf(r[ad] as string) === h.street)
      .map((r) => ({ acct: r[ia] as string, addr: r[ad] as string, zip: h.zip, use: r[iu] as string | null, modeled: r[im] != null }));
    for (const c of pickAddresses(rows, h.street, pq, 10)) out.push({ ...(c as (typeof rows)[number]), city: man.cities[h.zip] ?? null });
  }
  if (!out.length)
    return { kind: "streets", numberMissing: pq.number, items: hits.map((h) => ({ street: h.street, zip: h.zip, city: man.cities[h.zip] ?? null, n: h.n })) };
  if (pq.unit) {
    const exact = out.filter((c) => unitMatches(c.addr, pq.unit as string));
    if (exact.length) return { kind: "homes", items: exact.slice(0, 12) };
    // a mailing ZIP that SDAT files the unit under differently: try again without the ZIP
    if (pq.zip) {
      const again = await searchAddress(q.replace(new RegExp(`\\b${pq.zip}(-\\d{4})?\\b`), " "), signal);
      if (again.kind === "homes" && again.items.some((c) => unitMatches(c.addr, pq.unit as string))) return again;
    }
  }
  return { kind: "homes", items: out.slice(0, 12), askUnit: needsUnit(pq, out.map((c) => c.addr)) };
}
