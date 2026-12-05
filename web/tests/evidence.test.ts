import { describe, expect, it } from "vitest";
import { buildEvidence } from "@/lib/evidence";
import { findRow } from "@/lib/parcel";
import { model, shard } from "./helpers";

const ev = (zip: string, acct: string) => {
  const sh = shard(zip);
  return buildEvidence(sh, findRow(sh, acct)!, null, model().index, "test", {}, "2026-12-05");
};

describe("verdict never contradicts the nearby sales", () => {
  it("flag 1, sales median above the state value: says so and points to the record", () => {
    const e = ev("20706", "17020093997");
    expect(e.valuation?.flag).toBe(1);
    expect(e.comp_check.median_price_at_val_date).toBe(459000);
    expect(e.verdict.sales_say).toBe("higher");
    expect(e.verdict.headline).toMatch(/close call/i);
    expect(e.verdict.plain).toContain("point the other way");
  });
  it("model in line but sales lower: never says the sales 'also' agree (condo 6100 Westchester Park Dr #507, judge 1 round 2)", () => {
    const e = ev("20770", "17213562279");
    expect(e.valuation?.flag).toBe(0);
    expect(e.verdict.sales_say).toBe("lower");
    expect(e.verdict.plain).not.toContain("also come in lower");
    expect(e.verdict.plain).toContain("But the");
    expect(e.verdict.headline).toMatch(/sales come in lower/);
  });
  it("flag 2 above range, sales lower: headline says high and cites the median (flagship 12404 Whitehall Dr)", () => {
    const e = ev("20715", "17141671882");
    expect(e.verdict.level).toBe("above_range");
    expect(e.verdict.sales_say).toBe("lower");
    expect(e.verdict.headline).toBe("The state's value looks high");
    expect(e.verdict.plain).toContain("$537,600");
    expect(e.verdict.plain).toContain("45% were more than 10% above it");
    expect(e.comps.every((c) => c.use === "Residential (R)")).toBe(true);
  });
  it("a home that sold twice counts once; a 5-acre lot and townhouse sales are called out", () => {
    const e = ev("20716", "17070725689");
    const addrs = e.comps.map((c) => c.addr);
    expect(new Set(addrs).size).toBe(addrs.length);
    expect(e.comps.find((c) => c.addr === "16900 SAINT RIDGELY BLVD")?.sale_date).toBe("2026-06-24");
    expect(e.verdict.headline).toBe("Our model says high, with caveats");
    expect(e.verdict.plain).toContain("about 5 acres");
    expect(e.verdict.plain).toContain("town house");
    expect(e.comps[0].reasons.some((r) => r.startsWith("Different type"))).toBe(true);
  });
  it("evidence result carries the comp check it quotes", () => {
    const e = ev("20740", "17010004275");
    expect(e.verdict.plain).toContain("$418,300");
    expect(e.comp_check.median_price_at_val_date).toBe(418300);
  });
});
