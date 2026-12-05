import { describe, expect, it } from "vitest";
import { daysUntil, excessTax, inferArea, taxAreas, taxDifference, taxOn, whatIfBounds } from "../tax";
import { has, meta, shard, shardFiles } from "./real";

describe("tax arithmetic", () => {
  it("is assessment / 100 × rate", () => {
    expect(taxOn(100_000, 1)).toBe(1000);
    expect(taxDifference(500_000, 450_000, 1.112)).toBeCloseTo(556, 6);
    expect(taxDifference(450_000, 500_000, 1.112)).toBeCloseTo(-556, 6);
    expect(excessTax(450_000, 500_000, 1.112)).toBe(0);
  });
  it("bounds the what-if slider around both values", () => {
    const b = whatIfBounds(500_000, 425_000);
    expect(b.min).toBeLessThanOrEqual(425_000 * 0.6 + 5000);
    expect(b.max).toBeGreaterThanOrEqual(500_000 * 1.3);
    expect(b.min % 5000).toBe(0);
  });
  it("counts days to a deadline in calendar days", () => {
    expect(daysUntil("2027-01-04", new Date(2026, 11, 5))).toBe(30);
    expect(daysUntil("2026-12-05", new Date(2026, 11, 5))).toBe(0);
    expect(daysUntil("garbage")).toBeNull();
  });
});

describe.skipIf(!has("meta.json"))("taxing areas from meta.tax.rates", () => {
  it("builds unincorporated + one area per town", () => {
    const areas = taxAreas(meta());
    expect(areas[0].id).toBe("unincorporated");
    expect(areas.length).toBeGreaterThan(1);
    for (const a of areas) expect(a.total).toBeCloseTo(a.parts.reduce((s, p) => s + p.rate, 0), 6);
  });
});

describe.skipIf(!has("meta.json") || !shardFiles().length)("cross-check: our tax math reproduces the pipeline's est_excess_tax_yr", () => {
  it("for every flagged home in every zip", () => {
    const areas = taxAreas(meta());
    let n = 0;
    let inferred = 0;
    const off: string[] = [];
    for (const f of shardFiles()) {
      for (const p of shard(f.slice(0, 5)).parcels) {
        if (!p.flag || !p.est_excess_value || p.est_excess_tax_yr == null) continue;
        n++;
        // excess value is assessment − model value
        expect(Math.abs(p.assess_cur! - p.model_value! - p.est_excess_value)).toBeLessThan(1);
        const area = inferArea(areas, p.est_excess_value, p.est_excess_tax_yr);
        if (!area) continue;
        inferred++;
        const ours = Math.round(excessTax(p.assess_cur!, p.model_value!, area.total));
        if (Math.abs(ours - p.est_excess_tax_yr) > 2) off.push(`${p.acct}: ours ${ours} vs ${p.est_excess_tax_yr}`);
      }
    }
    expect(n).toBeGreaterThan(1000);
    expect(off).toEqual([]);
    // The rate is identifiable for most flagged homes; the rest are shown an area picker.
    expect(inferred / n).toBeGreaterThan(0.8);
  });
});
