import type { AppealRoute, Meta, Parcel } from "./types";

/**
 * Which appeal route applies to a home, from its SDAT valuation date (docs/CHANGES.md):
 *  - val_date 2025-01-01 or 2026-01-01 → not reassessed this winter → Petition for Review,
 *    deadline meta.tax.appeal.deadline;
 *  - val_date 2024-01-01 → Group 3, reassessed for Jan 1 2027 → appeal the new notice within
 *    45 days of its date (the new value is not in the data yet).
 */
export type RouteKind = "petition" | "reassessment" | "unknown";

export function routeKind(p: Pick<Parcel, "val_date">): RouteKind {
  const y = p.val_date?.slice(0, 4);
  if (y === "2025" || y === "2026") return "petition";
  if (y === "2024") return "reassessment";
  return "unknown";
}

export function findRoute(meta: Meta | null, kind: RouteKind): AppealRoute | null {
  const routes = meta?.tax?.appeal?.routes ?? [];
  if (kind === "petition") return routes.find((r) => /petition/i.test(r.name)) ?? null;
  if (kind === "reassessment") return routes.find((r) => /reassessment/i.test(r.name)) ?? null;
  return null;
}

export function newOwnerRoute(meta: Meta | null): AppealRoute | null {
  return (meta?.tax?.appeal?.routes ?? []).find((r) => /new owner/i.test(r.name)) ?? null;
}

/** SDAT Real Property Search identifiers: district = digits 3–4 of the account id, account = last 7. */
export function sdatIds(acct: string): { district: string; account: string } | null {
  if (!/^\d{11}$/.test(acct)) return null;
  return { district: acct.slice(2, 4), account: acct.slice(-7) };
}
