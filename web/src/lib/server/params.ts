import type { Initial } from "@/components/Result";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function readInitial(sp: SP): Initial {
  const excl = (one(sp.excl) ?? "").toUpperCase().replace(/[^A-E]/g, "").split("").filter(Boolean);
  const sq = Number(one(sp.sqft));
  const notice = one(sp.notice);
  const purchase = one(sp.purchase);
  return {
    excl: [...new Set(excl)],
    tight: one(sp.tight) === "1",
    sqft: Number.isInteger(sq) && sq > 0 ? sq : null,
    notice: notice && DATE.test(notice) ? notice : null,
    purchase: purchase && DATE.test(purchase) ? purchase : null,
  };
}
