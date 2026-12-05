import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseShard } from "../shard";
import { bucketOf, parseIndex, type Manifest } from "../split";
import { DATA, has, shard } from "./real";

const SPLIT = path.resolve(DATA, "../split");
const ok = fs.existsSync(path.join(SPLIT, "manifest.json")) && has("parcels/20740.json");

describe.skipIf(!ok)("scripts/split-shards.mjs output", () => {
  it("every 20740 parcel is in its chunk with the same comps (same sales, re-indexed)", () => {
    const m: Manifest = JSON.parse(fs.readFileSync(path.join(SPLIT, "manifest.json"), "utf8"));
    const full = shard("20740");
    const n = m.zips["20740"].chunks;
    const chunks = Array.from({ length: n }, (_, k) => parseShard(JSON.parse(fs.readFileSync(path.join(SPLIT, `acct/20740/${k}.json`), "utf8"))));
    expect(chunks.reduce((s, c) => s + c.parcels.length, 0)).toBe(full.parcels.length);
    for (const p of full.parcels) {
      const c = chunks[bucketOf(p.acct, n)];
      const q = c.parcels.find((x) => x.acct === p.acct)!;
      expect(q, p.acct).toBeTruthy();
      expect({ ...q, comps: [] }).toEqual({ ...p, comps: [] });
      expect(q.comps.map((i) => ({ ...c.sales[i], index: 0 }))).toEqual(p.comps.map((i) => ({ ...full.sales[i], index: 0 })));
    }
  });
  it("the search index lists every parcel", () => {
    const idx = parseIndex(JSON.parse(fs.readFileSync(path.join(SPLIT, "idx/20740.json"), "utf8")));
    const full = shard("20740");
    expect(idx.map((r) => r.acct)).toEqual(full.parcels.map((p) => p.acct));
    expect(idx.map((r) => r.flag)).toEqual(full.parcels.map((p) => p.flag));
  });
});
