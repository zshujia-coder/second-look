import "server-only";
import { looksOutside, matchStreets, needsUnit, parseQuery, pickAddresses, streetOf, unitMatches, type StreetRow } from "../address";
import { buildEvidence, DATA_VINTAGE, type Evidence } from "../evidence";
import { findRow, toParcel } from "../parcel";
import type { RouteFacts } from "../routes";
import { runScenario, type ScenarioError, type ScenarioResult } from "../scorer";
import { features, indexSeries, meta, mismatch, model, shardFor, zipCities, zipOfAcct } from "./store";
import fs from "node:fs";
import path from "node:path";

export type ApiError = { ok: false; error: string; message: string };

export function getEvidence(acct: string, zip: string | null, facts: RouteFacts, today?: string): ({ ok: true } & Evidence) | ApiError {
  const z = zip || zipOfAcct(acct);
  if (!z) return { ok: false, error: "not_found", message: "No Prince George's County parcel has that account number." };
  const sh = shardFor(z);
  if (!sh) return { ok: false, error: "not_covered", message: `ZIP ${z} is not in Second Look's coverage (Prince George's County only).` };
  const row = findRow(sh, acct);
  if (!row) return { ok: false, error: "not_found", message: `No parcel ${acct} in ZIP ${z}.` };
  const ev = buildEvidence(sh, row, zipCities()[z] ?? null, indexSeries(), model().version, facts, today, meta().tax.rates);
  return { ok: true, ...ev };
}

export type ScenarioResponse = (ScenarioResult & { contract: "second-look/scenario@1"; data_vintage: string }) | ScenarioError;

export function getScenario(acct: string, livingArea: number): ScenarioResponse {
  const z = zipOfAcct(acct);
  if (!z) return { ok: false, error: "not_found", message: "No Prince George's County parcel has that account number." };
  const sh = shardFor(z)!;
  const row = findRow(sh, acct)!;
  const p = toParcel(sh, row, null);
  const r = runScenario(model(), p, features(z, acct), livingArea, mismatch());
  return r.ok ? { contract: "second-look/scenario@1", data_vintage: DATA_VINTAGE, ...r } : r;
}

let streets: StreetRow[] | null = null;
export function search(q: string): ReturnType<typeof searchOnce> {
  const r = searchOnce(q);
  // a unit with a mailing ZIP that SDAT files elsewhere (6100 Westchester Park Dr #507 is under 20770, not 20740):
  // look again without the ZIP and say where it is filed
  if (r.ok && r.parsed.unit && r.parsed.zip && !r.candidates.some((c) => unitMatches(c.addr, r.parsed.unit as string))) {
    const again = searchOnce(q.replace(new RegExp(`\\b${r.parsed.zip}(-\\d{4})?\\b`), " "));
    const hit = again.candidates.filter((c) => unitMatches(c.addr, r.parsed.unit as string));
    if (hit.length)
      return { ...again, query: q, candidates: hit, more: false, note: `Unit ${r.parsed.unit} is filed under ZIP ${hit[0].zip} in SDAT's records, not ${r.parsed.zip}.` };
  }
  return r;
}

function searchOnce(q: string) {
  if (!streets) {
    streets = (JSON.parse(fs.readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "data", "streets.json"), "utf8")) as { rows: StreetRow[] }).rows;
  }
  // an SDAT account number (11 digits, spaces allowed) goes straight to its home
  const digits = q.replace(/[\s-]/g, "");
  if (/^\d{11}$/.test(digits)) {
    const z = zipOfAcct(digits);
    const sh = z ? shardFor(z) : null;
    const row = sh ? findRow(sh, digits) : undefined;
    if (sh && row) {
      const pp = toParcel(sh, row, zipCities()[sh.zip] ?? null);
      return { ok: true as const, query: q, parsed: parseQuery(q), streets: [], candidates: [{ acct: pp.acct, addr: pp.addr, zip: sh.zip, use: pp.use, city: pp.city }], outside: false, more: false, note: null };
    }
    return { ok: true as const, query: q, parsed: parseQuery(q), streets: [], candidates: [], outside: false, more: false, note: `No Prince George's County account ${digits} in Second Look's data. Check the number on your notice, or search by address.` };
  }
  const pq = parseQuery(q);
  const cities0 = zipCities();
  if ((pq.zip && !(pq.zip in cities0)) || looksOutside(pq)) {
    return { ok: true as const, query: q, parsed: pq, streets: [], candidates: [], outside: true, more: false, note: "That address looks outside Prince George's County. Second Look covers Prince George's County, Maryland only." };
  }
  const hits = matchStreets(streets, pq);
  const out: { acct: string; addr: string; zip: string; city: string | null; use: string | null }[] = [];
  const cities = zipCities();
  for (const h of hits) {
    const sh = shardFor(h.zip);
    if (!sh) continue;
    const ia = sh.cols.indexOf("acct");
    const ad = sh.cols.indexOf("addr");
    const iu = sh.cols.indexOf("use");
    const rows = sh.rows
      .filter((r) => streetOf(r[ad] as string) === h.street)
      .map((r) => ({ acct: r[ia] as string, addr: r[ad] as string, zip: sh.zip, use: r[iu] as string | null }));
    for (const c of pickAddresses(rows, h.street, pq, 1000)) out.push({ ...c, city: cities[h.zip] ?? null });
  }
  const exactUnit = pq.unit ? out.filter((c) => unitMatches(c.addr, pq.unit as string)) : [];
  const candidates = (exactUnit.length ? exactUnit : out).slice(0, 10);
  const askUnit = needsUnit(pq, candidates.map((c) => c.addr));
  return {
    ok: true as const,
    query: q,
    parsed: pq,
    streets: hits.map((h) => ({ street: h.street, zip: h.zip, city: cities[h.zip] ?? null, parcels: h.n })),
    candidates,
    outside: false,
    more: (exactUnit.length ? exactUnit : out).length > candidates.length,
    note: askUnit
      ? `This address has several units. Add your unit number (for example "${pq.number} ${pq.tokens.join(" ").toLowerCase()} 507").`
      : !hits.length
      ? "No Prince George's County street matches. Check the spelling, or try the street name only."
      : !pq.number
        ? "Add the house number to narrow this to one home."
        : !candidates.length
          ? `No house number ${pq.number} found on these streets. Check the number.`
          : null,
  };
}
