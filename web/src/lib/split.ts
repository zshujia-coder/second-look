import { parseShard } from "./shard";
import type { Flag, N, Parcel, Shard } from "./types";

/**
 * Client side of scripts/split-shards.mjs. The search loads a slim per-zip index; the result page
 * loads only the chunk holding its account. Both fall back to the full pipeline shard.
 */
export interface IndexRow {
  acct: string;
  addr: string;
  use: string | null;
  assess_cur: N;
  flag: Flag | null;
}

export interface Manifest {
  v: number;
  zips: Record<string, { chunks: number; rows: number }>;
}

/** Same function as the build script: last 6 digits of the account number, mod chunks. */
export function bucketOf(acct: string, chunks: number): number {
  const n = parseInt(acct.replace(/\D/g, "").slice(-6) || "0", 10);
  return n % chunks;
}

export function parseIndex(raw: unknown): IndexRow[] {
  const r = raw as { cols?: string[]; rows?: unknown[][] };
  if (!r?.cols || !Array.isArray(r.rows)) throw new Error("index malformed");
  const c = Object.fromEntries(r.cols.map((k, i) => [k, i]));
  return r.rows.map((row) => {
    const f = row[c.flag];
    return {
      acct: String(row[c.acct]),
      addr: String(row[c.addr] ?? ""),
      use: (row[c.use] as string) ?? null,
      assess_cur: typeof row[c.assess_cur] === "number" ? (row[c.assess_cur] as number) : null,
      flag: f === 0 || f === 1 || f === 2 ? (f as Flag) : null,
    };
  });
}

export const indexFromShard = (s: Shard): IndexRow[] => s.parcels.map((p: Parcel) => ({ acct: p.acct, addr: p.addr, use: p.use, assess_cur: p.assess_cur, flag: p.flag }));

export { parseShard };
