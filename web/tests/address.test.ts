import { describe, expect, it } from "vitest";
import { looksOutside, matchStreets, parseQuery, pickAddresses, streetOf, type StreetRow } from "@/lib/address";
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

describe("round-1 search fixes", () => {
  it("a bare number after the street is a unit", () => {
    expect(parseQuery("6100 westchester park dr 507").unit).toBe("507");
    expect(parseQuery("6100 westchester park dr apt 507").unit).toBe("507");
  });
  it("one typo per long word still finds the street", () => {
    expect(matchStreets(streets, parseQuery("7113 sunrse dr")).some((h) => h.street === "SUNRISE DR")).toBe(true);
    expect(matchStreets(streets, parseQuery("5010 edgewod rd")).some((h) => h.street === "EDGEWOOD RD")).toBe(true);
  });
  it("out-of-county words are recognized", () => {
    expect(looksOutside(parseQuery("1600 pennsylvania ave nw washington dc"))).toBe(true);
    expect(looksOutside(parseQuery("5010 edgewood rd college park"))).toBe(false);
  });
  it("'#507' and '# 507' are read as units (judge 1 round 2)", () => {
    expect(parseQuery("6100 westchester park dr #507").unit).toBe("507");
    expect(parseQuery("6100 Westchester Park Dr # 507").unit).toBe("507");
    expect(parseQuery("6100 Westchester Park Dr #507").tokens).toEqual(["WESTCHESTER", "PARK", "DR"]);
  });
});
