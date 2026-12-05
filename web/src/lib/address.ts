// Address matching against SDAT's premise addresses. Shared by the browser search and /api/search.

// Must match web/scripts/build-data.mjs
export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}
export function streetOf(addr: string): string {
  let s = (addr || "").toUpperCase().replace(/\s+/g, " ").trim();
  s = s.replace(/ UNIT .*$/, "");
  s = s.replace(/^\d+[A-Z0-9/-]*\s+/, "");
  return s.trim();
}
export function bucketOf(street: string, nBuckets: number): number {
  return fnv1a(street) % nBuckets;
}

const SUFFIX: Record<string, string> = {
  ROAD: "RD", STREET: "ST", AVENUE: "AVE", AV: "AVE", DRIVE: "DR", COURT: "CT", LANE: "LN", PLACE: "PL",
  TERRACE: "TER", TERR: "TER", BOULEVARD: "BLVD", PARKWAY: "PKWY", CIRCLE: "CIR", HIGHWAY: "HWY", TRAIL: "TRL",
  SQUARE: "SQ", LOOP: "LOOP", WAY: "WAY", PIKE: "PIKE", NORTH: "N", SOUTH: "S", EAST: "E", WEST: "W",
  FIRST: "1ST", SECOND: "2ND", THIRD: "3RD", FOURTH: "4TH", FIFTH: "5TH",
};
const NOISE = new Set(["MD", "MARYLAND", "USA", "APT", "UNIT", "#"]);

export interface ParsedQuery {
  number: string | null;
  unit: string | null;
  tokens: string[];
  zip: string | null;
}

export function parseQuery(q: string): ParsedQuery {
  let s = q.toUpperCase().replace(/[.,]/g, " ").replace(/\s+/g, " ").trim();
  let zip: string | null = null;
  const zm = s.match(/\b(2\d{4})(-\d{4})?$/);
  if (zm) {
    zip = zm[1];
    s = s.slice(0, zm.index).trim();
  }
  let unit: string | null = null;
  // "#507", "# 507", "UNIT 507", "APT 507" ("#" has no word boundary before it, so it is matched on its own)
  const um = s.match(/(?:\b(?:UNIT|APT)\s+|#\s*)([A-Z0-9-]+)\b/);
  if (um) {
    unit = um[1];
    s = (s.slice(0, um.index) + s.slice((um.index ?? 0) + um[0].length)).trim();
  }
  let number: string | null = null;
  const nm = s.match(/^(\d+[A-Z]?)\s+/);
  if (nm) {
    number = nm[1];
    s = s.slice(nm[0].length);
  }
  const tokens = s
    .split(" ")
    .filter((t) => t && !NOISE.has(t))
    .map((t) => SUFFIX[t] ?? t);
  // "6100 Westchester Park Dr 507": a bare number after the street is a unit
  if (!unit && number && tokens.length > 1 && /^\d+[A-Z]?$/.test(tokens[tokens.length - 1])) unit = tokens.pop() as string;
  return { number, unit, tokens, zip };
}

/** Words that say the address is outside Maryland's Prince George's County. */
const ELSEWHERE = new Set(["DC", "VA", "VIRGINIA", "WASHINGTON", "BALTIMORE", "ANNAPOLIS", "ROCKVILLE", "BETHESDA", "ARLINGTON", "ALEXANDRIA"]);
export function looksOutside(pq: ParsedQuery): boolean {
  return pq.tokens.some((t) => ELSEWHERE.has(t));
}

/** True when `addr` ends with the given unit ("UNIT 507"). */
export function unitMatches(addr: string, unit: string): boolean {
  return addr.toUpperCase().replace(/-/g, "").endsWith("UNIT " + unit.replace(/-/g, ""));
}

function lev1(a: string, b: string): boolean {
  // edit distance <= 1
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0,
    j = 0,
    edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (a.length < b.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

export type StreetRow = [string, string, number];

export interface StreetHit {
  street: string;
  zip: string;
  n: number;
  score: number;
}

/** Streets whose words start with every typed word. City names typed after the street are tolerated. */
export function matchStreets(rows: StreetRow[], pq: ParsedQuery, limit = 8): StreetHit[] {
  const exact = matchStreetsWith(rows, pq, limit, (w, t) => w.startsWith(t));
  if (exact.length && exact[0].score >= pq.tokens.length * 10) return exact; // every word matched as typed
  // allow one typo per word of four letters or more ("sunrse" → SUNRISE, "brnch" → BRANCH); keep it only if it explains more words
  const fuzzy = matchStreetsWith(rows, pq, limit, (w, t) => w.startsWith(t) || (t.length >= 4 && (lev1(t, w) || lev1(t, w.slice(0, t.length)))));
  return fuzzy.length && (!exact.length || fuzzy[0].score > exact[0].score) ? fuzzy : exact;
}

function matchStreetsWith(rows: StreetRow[], pq: ParsedQuery, limit: number, wordMatch: (w: string, t: string) => boolean): StreetHit[] {
  if (!pq.tokens.length) return [];
  const hits: StreetHit[] = [];
  for (const [street, zip, n] of rows) {
    if (pq.zip && zip !== pq.zip) continue;
    const words = street.split(" ");
    let matched = 0;
    let firstMiss = -1;
    pq.tokens.forEach((t, i) => {
      if (words.some((w) => wordMatch(w, t))) matched++;
      else if (firstMiss < 0) firstMiss = i;
    });
    // all tokens must match, except trailing ones (a city name after the street)
    const leading = firstMiss < 0 ? pq.tokens.length : firstMiss;
    if (leading === 0 || matched < leading) continue;
    const exact = words.join(" ") === pq.tokens.slice(0, leading).join(" ");
    const score = leading * 10 + (exact ? 5 : 0) + (words[0].startsWith(pq.tokens[0]) ? 3 : 0) - words.length * 0.1;
    hits.push({ street, zip, n, score });
  }
  hits.sort((a, b) => b.score - a.score || b.n - a.n);
  const top = hits.length ? hits[0].score : 0;
  return hits.filter((h) => h.score >= top - 3).slice(0, limit);
}

export interface AddrCandidate {
  acct: string;
  addr: string;
  zip: string;
  use: string | null;
}

/** Rows on `street` with the house number (and unit, if given). Without a number, the street's first homes. */
export function pickAddresses(
  rows: { acct: string; addr: string; zip: string; use: string | null }[],
  street: string,
  pq: ParsedQuery,
  limit = 12,
): AddrCandidate[] {
  const onStreet = rows.filter((r) => streetOf(r.addr) === street);
  if (!pq.number) return onStreet.slice(0, limit);
  const num = pq.number;
  let m = onStreet.filter((r) => r.addr.toUpperCase().startsWith(num + " ") || r.addr.toUpperCase().startsWith(num));
  m = m.filter((r) => {
    const lead = r.addr.split(" ")[0].toUpperCase();
    return lead === num || lead.replace(/[A-Z]$/, "") === num;
  });
  if (pq.unit) {
    const mu = m.filter((r) => unitMatches(r.addr, pq.unit as string));
    if (mu.length) m = mu;
  } else {
    // a condo building without a unit: numbered homes first, parking and storage units ("PS53", "TR 6 P") after
    const home = (a: string) => /UNIT \d+[A-Z]?$/.test(a.toUpperCase());
    m = [...m].sort((a, b) => Number(home(b.addr)) - Number(home(a.addr)));
  }
  return m.slice(0, limit);
}

/** True when the candidates are units in one building and the query gave no unit: ask for it. */
export function needsUnit(pq: ParsedQuery, addrs: string[]): boolean {
  return !pq.unit && addrs.length > 1 && addrs.filter((a) => /\bUNIT\b/.test(a.toUpperCase())).length > 1;
}
