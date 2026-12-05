import { describe, expect, it } from "vitest";
import { buildComps, compCheck } from "@/lib/comps";
import { toParcel, toSale } from "@/lib/parcel";
import { model, shard } from "./helpers";

const ix = model().index;

describe("comparable sales", () => {
  const sh = shard("20740");
  const row = sh.rows.find((r) => r[1] === "5010 EDGEWOOD RD")!;
  const p = toParcel(sh, row, null);
  const sales = p.comps!.map((i) => toSale(sh, i));
  const comps = buildComps(p, sales, ix);

  it("states each sale at the subject's valuation date (equals the pipeline's 2026-01-01 adjustment)", () => {
    expect(p.val_date).toBe("2026-01-01");
    comps.forEach((c, k) => expect(Math.abs(c.price_at_val_date - sales[k].time_adj_price)).toBeLessThanOrEqual(100));
  });

  it("brief case: $430,900 assessment; excluding the lowest sale moves the median $418,300 -> $441,850", () => {
    expect(p.assess_cur).toBe(430900);
    const all = compCheck(p, comps, new Set(), false);
    expect(all.median_price_at_val_date).toBe(418300);
    const lowest = [...comps].sort((a, b) => a.price_at_val_date - b.price_at_val_date)[0];
    const ex = compCheck(p, comps, new Set([lowest.letter]), false);
    expect(ex.median_price_at_val_date).toBe(441850);
  });

  it("re-aligns comps for a 2025 valuation date (not left at 2026-01-01)", () => {
    const r2 = sh.rows.find((r) => r[23] === "2025-01-01" && Array.isArray(r[21]) && (r[21] as number[]).length === 5)!;
    const p2 = toParcel(sh, r2, null);
    const s2 = p2.comps!.map((i) => toSale(sh, i));
    const c2 = buildComps(p2, s2, ix);
    const moved = c2.some((c, k) => Math.abs(c.price_at_val_date - s2[k].time_adj_price) > 100);
    expect(moved).toBe(true);
  });

  it("sparse evidence is labelled", () => {
    const c = compCheck(p, comps, new Set(["A", "B", "C"]), false);
    expect(c.n).toBe(2);
    expect(c.sparse).toBe(true);
    expect(compCheck(p, comps, new Set(["A", "B", "C", "D", "E"]), false).median_price_at_val_date).toBeNull();
  });
});
