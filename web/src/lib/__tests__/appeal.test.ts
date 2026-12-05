import { describe, expect, it } from "vitest";
import { findRoute, newOwnerRoute, routeKind, sdatIds } from "../appeal";
import { has, meta, shard, shardFiles } from "./real";

describe("appeal route", () => {
  it.runIf(has("meta.json"))("every valuation date in every shard maps to a route the meta file defines", () => {
    const m = meta();
    const petition = findRoute(m, "petition");
    const reassess = findRoute(m, "reassessment");
    expect(petition?.deadline).toBe(m.tax?.appeal?.deadline);
    expect(reassess).not.toBeNull();
    expect(reassess?.deadline ?? null).toBeNull(); // the 45-day clock starts at the notice: no fixed date
    expect(newOwnerRoute(m)).not.toBeNull();
    const seen = new Map<string, number>();
    for (const f of shardFiles()) for (const p of shard(f.replace(".json", "")).parcels) seen.set(p.val_date ?? "null", (seen.get(p.val_date ?? "null") ?? 0) + 1);
    for (const [d] of seen) {
      if (d === "null") continue;
      expect(routeKind({ val_date: d }), d).not.toBe("unknown");
    }
    expect([...seen.keys()].some((d) => routeKind({ val_date: d }) === "reassessment")).toBe(true);
  });

  it("splits SDAT ids the way the Real Property Search expects", () => {
    const m = has("parcels/20740.json") ? shard("20740").parcels.find((p) => /^\d{11}$/.test(p.acct)) : null;
    if (!m) return;
    const ids = sdatIds(m.acct)!;
    expect(ids.district).toBe(m.acct.slice(2, 4));
    expect(ids.account).toHaveLength(7);
    expect(sdatIds("not-an-acct")).toBeNull();
  });
});
