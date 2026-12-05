import { describe, expect, it } from "vitest";
import { matchStreets, parseQuery, pickAddresses, streetOf, type StreetRow } from "@/lib/address";
import { readJson, shard } from "./helpers";

const streets = readJson<{ rows: StreetRow[] }>("public/data/streets.json").rows;

describe("address search", () => {
  it("parses number, street, zip, unit", () => {
    const p = parseQuery("5010 Edgewood Road, College Park, MD 20740");
    expect(p.number).toBe("5010");
    expect(p.zip).toBe("20740");
    expect(p.tokens.slice(0, 2)).toEqual(["EDGEWOOD", "RD"]);
    expect(parseQuery("9621 Milestone Way Unit D-1").unit).toBe("D-1");
  });
  it("finds the exact home", () => {
    const pq = parseQuery("5010 edgewood rd 20740");
    const hits = matchStreets(streets, pq);
    expect(hits[0]).toMatchObject({ street: "EDGEWOOD RD", zip: "20740" });
    const sh = shard("20740");
    const rows = sh.rows.map((r) => ({ acct: r[0] as string, addr: r[1] as string, zip: "20740", use: r[4] as string }));
    const c = pickAddresses(rows, "EDGEWOOD RD", pq);
    expect(c.map((x) => x.addr)).toEqual(["5010 EDGEWOOD RD"]);
  });
  it("ambiguous street names return several ZIPs", () => {
    const hits = matchStreets(streets, parseQuery("main st"));
    expect(new Set(hits.map((h) => h.zip)).size).toBeGreaterThan(1);
  });
  it("no match outside the county", () => expect(matchStreets(streets, parseQuery("1600 Pennsylvania Ave 20500"))).toHaveLength(0));
  it("street label matches build-data", () => expect(streetOf("9621 MILESTONE WAY UNIT D-1")).toBe("MILESTONE WAY"));
});
