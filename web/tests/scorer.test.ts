import { describe, expect, it } from "vitest";
import { runScenario, valueAt } from "@/lib/scorer";
import { toParcel } from "@/lib/parcel";
import { feats, mismatch, model, shard } from "./helpers";

const M = model();
const MM = mismatch();

describe("scorer reproduces the published model value", () => {
  for (const zip of ["20740", "20772", "20706", "20607"]) {
    it(`every modeled parcel in ${zip}`, () => {
      const sh = shard(zip);
      const F = feats(zip);
      let n = 0;
      let bad = 0;
      for (const r of sh.rows) {
        const p = toParcel(sh, r, null);
        if (p.model_value == null || MM.has(p.acct)) continue;
        const v = valueAt(M, F[p.acct], p.val_date!);
        n++;
        if (v.value !== p.model_value || v.lo !== p.model_lo || v.hi !== p.model_hi) bad++;
      }
      expect(n).toBeGreaterThan(100);
      expect(bad).toBe(0);
    });
  }
});

describe("living-area scenario", () => {
  const sh = shard("20740");
  const F = feats("20740");
  const row = sh.rows.find((r) => r[1] === "5010 EDGEWOOD RD")!;
  const p = toParcel(sh, row, null);
  it("record value at the record's living area", () => {
    const r = runScenario(M, p, F[p.acct], p.sqft!, MM);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.record.model_value).toBe(p.model_value);
      expect(r.scenario.model_value).toBe(p.model_value);
      expect(r.warnings[0]).toMatch(/nothing changed/);
    }
  });
  it("a record 10%+ too large points to a correction whatever the model does (judge 1 round 2)", () => {
    const r = runScenario(M, p, F[p.acct], 700, MM);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.reading.route_hint).toBe("error_review");
      expect(r.reading.text).toMatch(/correct/);
    }
  });
  it("a 7% interior-vs-exterior gap is not called an error; the opposite move is warned about", () => {
    const r = runScenario(M, p, F[p.acct], 760, MM);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.reading.route_hint).toBe(null);
      expect(r.reading.size).toBe("small");
      expect(r.warnings.join(" ")).toMatch(/other way/);
    }
  });
  it("only living area changes; state value fixed", () => {
    const r = runScenario(M, p, F[p.acct], 1200, MM);
    expect(r.ok && r.changed_field).toBe("living_area_sqft");
    if (r.ok) {
      expect(r.state_value.full_cash_value).toBe(p.assess_cur);
      expect(r.scenario.model_value).not.toBe(r.record.model_value);
    }
  });
  it("rejects invalid input", () => {
    for (const bad of [0, -5, 50, 99999, 1200.5, NaN]) {
      const r = runScenario(M, p, F[p.acct], bad, MM);
      expect(r.ok).toBe(false);
    }
  });
});
