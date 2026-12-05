import { describe, expect, it } from "vitest";
import { ShardError, compSizeGap, parseShard, pickExample, ownSaleSupportsAssessment } from "../shard";
import { has, json, shard, shardFiles } from "./real";

describe("parseShard rejects malformed input", () => {
  it("throws ShardError, never returns half a shard", () => {
    expect(() => parseShard(null)).toThrow(ShardError);
    expect(() => parseShard({ zip: "abc", rows: [] })).toThrow(ShardError);
    expect(() => parseShard({ zip: "20740" })).toThrow(ShardError);
    expect(() => parseShard({ zip: "20740", cols: ["addr"], rows: [] })).toThrow(/acct/);
  });
});

describe.skipIf(!shardFiles().length)("every real shard", () => {
  it("parses, matches columns by name, and keeps comps in range", () => {
    let parcels = 0;
    for (const f of shardFiles()) {
      const raw = json<{ rows: unknown[]; sales?: unknown[] }>(`parcels/${f}`);
      const s = shard(f.slice(0, 5));
      expect(s.zip).toBe(f.slice(0, 5));
      expect(s.parcels.length).toBe(raw.rows.length);
      for (const p of s.parcels) {
        expect(p.acct).toMatch(/^\d+$/);
        for (const c of p.comps) expect(c).toBeLessThan(s.sales.length);
        if (p.model_value != null) {
          expect(p.model_lo!).toBeLessThanOrEqual(p.model_value);
          expect(p.model_hi!).toBeGreaterThanOrEqual(p.model_value);
        }
      }
      parcels += s.parcels.length;
    }
    expect(parcels).toBeGreaterThan(100_000);
  });
});

describe.skipIf(!has("parcels/20740.json"))("the 'Try a real example' pick", () => {
  it("is a flagged, modelled 20740 home whose own sale does not contradict the flag", () => {
    const p = pickExample(shard("20740"))!;
    expect(p).toBeTruthy();
    expect(p.flag).toBe(2);
    expect(p.comps.length).toBeGreaterThan(0);
    expect(ownSaleSupportsAssessment(p)).toBe(false);
    // a typical case, not an outlier: similar-size comps and a moderate ratio
    expect(compSizeGap(p, shard("20740").sales)!).toBeLessThanOrEqual(0.2);
    expect(p.ratio!).toBeLessThanOrEqual(1.3);
    // stable
    expect(pickExample(shard("20740"))!.acct).toBe(p.acct);
  });
});
