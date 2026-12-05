import { describe, expect, it } from "vitest";
import { routeKind, sdatIds } from "../appeal";
import { usd } from "../format";
import { gapPct, position, reasoning, verdictKey } from "../verdict";
import { has, meta, shard } from "./real";

describe("verdict mapping", () => {
  it("maps the contract's flag codes", () => {
    expect(verdictKey(0)).toBe("in_line");
    expect(verdictKey(1)).toBe("worth_a_look");
    expect(verdictKey(2)).toBe("over");
    expect(verdictKey(null)).toBe("unknown");
  });
});

describe("appeal routing", () => {
  it("uses the valuation date", () => {
    expect(routeKind({ val_date: "2025-01-01" })).toBe("petition");
    expect(routeKind({ val_date: "2026-01-01" })).toBe("petition");
    expect(routeKind({ val_date: "2024-01-01" })).toBe("reassessment");
    expect(routeKind({ val_date: null })).toBe("unknown");
  });
  it("splits an account id for SDAT search", () => {
    expect(sdatIds("17010008391")).toEqual({ district: "01", account: "0008391" });
    expect(sdatIds("123")).toBeNull();
  });
});

describe.skipIf(!has("meta.json") || !has("parcels/20740.json"))("verdicts on real 20740 homes", () => {
  it("agree with the documented thresholds on ratio = SDAT / model", () => {
    const f = meta().backtest!.flag!;
    const t1 = f.threshold_flag1!;
    const t2 = f.threshold_flag2!;
    let checked = 0;
    for (const p of shard("20740").parcels) {
      if (p.flag == null || p.assess_cur == null || p.model_value == null) continue;
      const r = p.assess_cur / p.model_value;
      // allow rounding at the boundary
      if (Math.abs(r - t1) < 2e-3 || Math.abs(r - t2) < 2e-3) continue;
      const expected = r > t2 ? 2 : r > t1 ? 1 : 0;
      expect(p.flag, p.acct).toBe(expected);
      checked++;
    }
    expect(checked).toBeGreaterThan(5000);
  });
  it("reasoning quotes the home's own figures and its interval position", () => {
    const m = meta();
    for (const p of shard("20740").parcels.filter((x) => x.flag != null)) {
      const text = reasoning(p, m).join(" ");
      expect(text).toContain(usd(p.assess_cur));
      expect(text).toContain(usd(p.model_value));
      const pos = position(p);
      if (pos === "above") expect(text).toMatch(/above the model's 80% range/);
      if (pos === "within") expect(text).toMatch(/inside the model's 80% range/);
      expect(gapPct(p)).not.toBeNull();
      if (p.flag === 2) expect(text).toContain("75%");
    }
  });
});
