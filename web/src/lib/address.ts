/**
 * Address normalisation and matching. streets.json labels are upper case with a normalised
 * suffix ("KNOX RD"); people type "4321 Knox Road, College Park 20740". Both go through the
 * same normaliser, so matching is token-for-token.
 */

export const SUFFIX: Record<string, string> = {
  ALLEY: "ALY", AVENUE: "AVE", AV: "AVE", AVN: "AVE", BOULEVARD: "BLVD", BLV: "BLVD", BRANCH: "BR", BRIDGE: "BRG",
  CIRCLE: "CIR", CIRC: "CIR", COURT: "CT", CRT: "CT", COURTS: "CTS", COVE: "CV", CRESCENT: "CRES", CROSSING: "XING",
  DRIVE: "DR", DRV: "DR", EXPRESSWAY: "EXPY", FREEWAY: "FWY", GARDENS: "GDNS", GLEN: "GLN", GROVE: "GRV",
  HEIGHTS: "HTS", HIGHWAY: "HWY", HILL: "HL", HOLLOW: "HOLW", LANDING: "LNDG", LANE: "LN", LOOP: "LOOP",
  MANOR: "MNR", MEADOW: "MDW", MEADOWS: "MDWS", MILL: "ML", PARKWAY: "PKWY", PKY: "PKWY", PIKE: "PIKE", PLACE: "PL",
  PLAZA: "PLZ", POINT: "PT", RIDGE: "RDG", ROAD: "RD", RUN: "RUN", SQUARE: "SQ", STREET: "ST", STR: "ST",
  TERRACE: "TER", TERR: "TER", TRAIL: "TRL", TURNPIKE: "TPKE", VIEW: "VW", VILLAGE: "VLG", WAY: "WAY",
};
export const DIRECTION: Record<string, string> = {
  NORTH: "N", SOUTH: "S", EAST: "E", WEST: "W", NORTHEAST: "NE", NORTHWEST: "NW", SOUTHEAST: "SE", SOUTHWEST: "SW",
};
const STATE_WORDS = new Set(["MD", "MARYLAND", "USA", "US"]);

const tokens = (s: string) =>
  s
    .toUpperCase()
    .replace(/#/g, " # ")
    .replace(/[^A-Z0-9# ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);

/**
 * Upper case, punctuation to spaces, collapsed; direction words abbreviated anywhere, the street
 * TYPE abbreviated only when it is the last word ("Old Branch Avenue" → "OLD BRANCH AVE").
 */
export function normalize(s: string): string {
  const t = tokens(s).map((w) => DIRECTION[w] ?? w);
  if (t.length > 1) {
    const last = t.length - 1;
    t[last] = SUFFIX[t[last]] ?? t[last];
  }
  return t.join(" ");
}

export interface AddressQuery {
  /** House number as typed, e.g. "4321" or "4321A". */
  number: string | null;
  /** Unit with spaces removed ("402D"). */
  unit: string | null;
  zip: string | null;
  /** Normalised street part ("KNOX RD"), possibly partial ("KNO"). */
  street: string;
}

const UNIT_RE = /(?:\b(?:APT|APARTMENT|UNIT|STE|SUITE)\b\.?|#)\s*([A-Z0-9][A-Z0-9 -]*)$/i;

/** Splits free text into number, street, unit and zip. Tolerates commas, a city and "MD". */
export function parseQuery(input: string): AddressQuery {
  let text = input.trim();
  let zip: string | null = null;
  // The zip is a 5-digit token at the END of the text and never the first token (a house number).
  const zm = text.match(/[\s,](\d{5})(?:-\d{4})?\s*$/);
  if (zm) {
    zip = zm[1];
    text = text.slice(0, zm.index);
  }
  const parts = text.split(",").map((x) => x.trim()).filter(Boolean);
  let main = parts[0] ?? "";
  let unit: string | null = null;
  const um = main.match(UNIT_RE);
  if (um) {
    unit = um[1].toUpperCase().replace(/[\s-]+/g, "");
    main = main.slice(0, um.index);
  } else if (parts[1]) {
    const um2 = parts[1].match(/^(?:\b(?:APT|APARTMENT|UNIT|STE|SUITE)\b\.?|#)\s*([A-Z0-9][A-Z0-9 -]*)$/i);
    if (um2) unit = um2[1].toUpperCase().replace(/[\s-]+/g, "");
  }
  let t = tokens(main).filter((w) => w !== "#" && !STATE_WORDS.has(w));
  let number: string | null = null;
  if (t.length && /^\d+[A-Z]?$/.test(t[0]) && !/^\d+(ST|ND|RD|TH)$/.test(t[0])) {
    number = t[0];
    t = t.slice(1);
  }
  return { number, unit, zip, street: normalize(t.join(" ")) };
}

const canonCache = new Map<string, string>();
/** streets.json labels are mostly normalised already; a few still say "ROAD" or "DRIVE". */
export function canonical(label: string): string {
  let c = canonCache.get(label);
  if (c == null) {
    c = normalize(label);
    canonCache.set(label, c);
  }
  return c;
}

export interface StreetHit {
  street: string;
  zip: string;
  count: number;
  score: number;
}

/**
 * Ranks streets.json rows for a query. Prefix match on the whole label beats a match on a later
 * word, which beats every token present somewhere. A zip in the query filters to it.
 */
export function matchStreets(rows: [string, string, number][], q: AddressQuery, limit = 8): StreetHit[] {
  const s = q.street.trim();
  if (s.length < 2) return [];
  const qTokens = s.split(" ");
  const hits: StreetHit[] = [];
  for (const [street, zip, count] of rows) {
    if (q.zip && zip !== q.zip) continue;
    const canon = canonical(street);
    let score = 0;
    if (canon === s || street === s) score = 100;
    else if (canon.startsWith(s) || street.startsWith(s)) score = 80;
    else if ((" " + canon).includes(" " + s) || (" " + street).includes(" " + s)) score = 60;
    else {
      const words = canon.split(" ");
      const all = qTokens.every((t) => words.some((w) => w.startsWith(t)));
      if (all) score = 40;
    }
    if (score) hits.push({ street, zip, count, score });
  }
  hits.sort((a, b) => b.score - a.score || b.count - a.count || a.street.localeCompare(b.street) || a.zip.localeCompare(b.zip));
  return hits.slice(0, limit);
}

export interface ParsedAddr {
  number: string | null;
  numberInt: number | null;
  street: string;
  unit: string | null;
}

/** Splits a parcel's `addr` ("4321 KNOX RD UNIT 2") into its parts. */
export function parseParcelAddr(addr: string): ParsedAddr {
  const q = parseQuery(addr);
  const n = q.number ? parseInt(q.number, 10) : NaN;
  return { number: q.number, numberInt: Number.isFinite(n) ? n : null, street: q.street, unit: q.unit };
}

/** True when the parcel's street equals the label, comparing canonical forms. */
export function sameStreet(parcelStreet: string, label: string): boolean {
  return parcelStreet === canonical(label);
}

export type StreetIndex<T> = Map<string, { p: T; a: ParsedAddr }[]>;

/** Groups a shard's parcels by canonical street once, so each lookup is a map hit. */
export function buildStreetIndex<T extends { addr: string }>(parcels: T[]): StreetIndex<T> {
  const idx: StreetIndex<T> = new Map();
  for (const p of parcels) {
    const a = parseParcelAddr(p.addr);
    if (!a.street) continue;
    let list = idx.get(a.street);
    if (!list) idx.set(a.street, (list = []));
    list.push({ p, a });
  }
  for (const list of idx.values())
    list.sort((x, y) => (x.a.numberInt ?? 1e9) - (y.a.numberInt ?? 1e9) || (x.a.number ?? "").localeCompare(y.a.number ?? "") || (x.a.unit ?? "").localeCompare(y.a.unit ?? "", undefined, { numeric: true }));
  return idx;
}

/** Parcels on a street, filtered by a typed house-number prefix and unit prefix, in house-number order. */
export function parcelsOnStreet<T extends { addr: string }>(index: StreetIndex<T>, label: string, number?: string | null, unit?: string | null): T[] {
  const list = index.get(canonical(label)) ?? [];
  return list.filter(({ a }) => (!number || (a.number ?? "").startsWith(number)) && (!unit || (a.unit ?? "").startsWith(unit))).map((x) => x.p);
}

/** Title-cases an upper-case address for display: "4321 KNOX RD" → "4321 Knox Rd". */
export function displayAddr(addr: string): string {
  return addr
    .toLowerCase()
    .replace(/\b([a-z])/g, (c) => c.toUpperCase())
    .replace(/\b(Ne|Nw|Se|Sw)\b/g, (d) => d.toUpperCase());
}
