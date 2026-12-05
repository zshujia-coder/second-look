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
  it("flag 2 above range, sales lower: headline says high and cites the median", () => {
    const e = ev("20716", "17070725689");
    expect(e.verdict.level).toBe("above_range");
    expect(e.verdict.sales_say).toBe("lower");
    expect(e.verdict.plain).toContain("$530,000");
  });
  it("evidence result carries the comp check it quotes", () => {
    const e = ev("20740", "17010004275");
    expect(e.verdict.plain).toContain("$418,300");
    expect(e.comp_check.median_price_at_val_date).toBe(418300);
  });
});
