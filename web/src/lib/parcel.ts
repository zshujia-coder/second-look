import type { Parcel, Row, Sale, Shard } from "./types";

export function toParcel(sh: Shard, r: Row, city: string | null): Parcel {
  const o: Record<string, unknown> = {};
  sh.cols.forEach((c, i) => (o[c] = r[i]));
  return { ...(o as unknown as Parcel), zip: sh.zip, city, flag: (o.flag as Parcel["flag"]) ?? null };
}

export function toSale(sh: Shard, i: number): Sale {
  const r = sh.sales[i];
  const o: Record<string, unknown> = {};
  sh.sales_cols.forEach((c, k) => (o[c] = r[k]));
  return o as unknown as Sale;
}

export function findRow(sh: Shard, acct: string): Row | undefined {
  const ia = sh.cols.indexOf("acct");
  return sh.rows.find((r) => r[ia] === acct);
}

/** "9902 51ST TER" -> "9902 51st Ter"; keeps unit letters readable. */
export function titleAddr(a: string): string {
  return a
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase())
    .replace(/\b(\d+)(St|Nd|Rd|Th)\b/g, (_, n, s) => n + s.toLowerCase())
    .replace(/\bUnit\b/, "Unit")
    .replace(/\b(Ne|Nw|Se|Sw)\b/g, (m) => m.toUpperCase());
}

export const MODELED_USES = ["Residential (R)", "Town House (TH)", "Residential Condominium (U)"];

export function unsupportedReason(p: Parcel): string | null {
  if (p.model_value != null) return null;
  if (p.use && !MODELED_USES.includes(p.use)) {
    return `This parcel is classed as "${p.use}". Second Look only models single-family homes, townhouses and condominiums.`;
  }
  if (p.sqft == null) return "SDAT's record for this home has no living area, so the model cannot value it.";
  if (p.lat == null) return "SDAT's record for this home has no map location, so the model cannot value it.";
  return "Second Look has no model estimate for this parcel.";
}
