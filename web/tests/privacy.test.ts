import { describe, expect, it } from "vitest";
import { buildEvidence } from "@/lib/evidence";
import { model, shard } from "./helpers";

describe("privacy", () => {
  it("evidence carries no owner, grantor or per-parcel homestead fields", () => {
    const sh = shard("20740");
    const ev = buildEvidence(sh, sh.rows[5], "COLLEGE PARK", model().index, "v", {}, "2026-12-05");
    const keys: string[] = [];
    const walk = (o: unknown) => {
      if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) { keys.push(k.toLowerCase()); walk(v); }
    };
    walk(ev);
    for (const k of ["owner", "grantor", "homestead", "control", "mortgage"]) expect(keys.some((x) => x.includes(k))).toBe(false);
  });
  it("parcel output carries only documented fields (no raw tax figure, last sale or internal comp indexes)", () => {
    const sh = shard("20740");
    const ev = buildEvidence(sh, sh.rows[5], "COLLEGE PARK", model().index, "v", {}, "2026-12-05");
    for (const k of ["est_excess_value", "est_excess_tax_yr", "last_sale_price", "last_sale_date", "comps", "dwelling", "grade"])
      expect(Object.keys(ev.parcel)).not.toContain(k);
  });
  it("shard columns contain no owner or homestead fields", () => {
    const cols = shard("20740").cols.join(" ").toLowerCase();
    for (const k of ["owner", "grantor", "homestead", "hq"]) expect(cols).not.toContain(k);
  });
});
