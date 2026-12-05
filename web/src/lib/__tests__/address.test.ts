import { describe, expect, it } from "vitest";
import { buildStreetIndex, displayAddr, matchStreets, normalize, parcelsOnStreet, parseParcelAddr, parseQuery } from "../address";
import { has, shard, streets } from "./real";

describe("normalize", () => {
  it("abbreviates suffixes and directions, strips punctuation", () => {
    expect(normalize("Knox Road")).toBe("KNOX RD");
    expect(normalize("rhode island avenue")).toBe("RHODE ISLAND AVE");
    expect(normalize("51st Terrace")).toBe("51ST TER");
    expect(normalize("Old Branch Avenue")).toBe("OLD BRANCH AVE");
    expect(normalize("Stewart Ct")).toBe("STEWART CT");
    expect(normalize("North  Capitol   Street")).toBe("N CAPITOL ST");
  });
});

describe("parseQuery", () => {
  it("splits number, street, unit and zip", () => {
    expect(parseQuery("4321 Knox Road, College Park, MD 20740")).toEqual({ number: "4321", unit: null, zip: "20740", street: "KNOX RD" });
    expect(parseQuery("10825 Lanham Severn Rd Unit 1")).toMatchObject({ number: "10825", unit: "1", street: "LANHAM SEVERN RD" });
    expect(parseQuery("6214 Westchester Park Dr Unit 402 D")).toMatchObject({ number: "6214", unit: "402D", street: "WESTCHESTER PARK DR" });
    expect(parseQuery("5008 Stewart Ct")).toMatchObject({ number: "5008", unit: null, street: "STEWART CT" });
    expect(parseQuery("20701 Some Rd")).toMatchObject({ number: "20701", zip: null });
    expect(parseQuery("12 Main St #4B")).toMatchObject({ number: "12", unit: "4B", street: "MAIN ST" });
    expect(parseQuery("12 Main St, Apt 3")).toMatchObject({ number: "12", unit: "3", street: "MAIN ST" });
    expect(parseQuery("knox")).toMatchObject({ number: null, zip: null, street: "KNOX" });
    expect(parseQuery("51st ter")).toMatchObject({ number: null, street: "51ST TER" });
  });
  it("treats a leading ordinal street as a street, not a house number", () => {
    expect(parseQuery("100th Ave").number).toBeNull();
  });
});

describe("displayAddr", () => {
  it("title-cases", () => expect(displayAddr("9902 51ST TER")).toBe("9902 51st Ter"));
});

describe.skipIf(!has("streets.json") || !has("parcels/20740.json"))("round trip on every real 20740 address", () => {
  it("finds each numbered home from the way a person would type it", () => {
    const rows = streets().rows;
    const s = shard("20740");
    const index = buildStreetIndex(s.parcels);
    let tried = 0;
    const misses: string[] = [];
    for (const p of s.parcels) {
      const a = parseParcelAddr(p.addr);
      if (!a.number || !a.street) continue;
      tried++;
      const typed = `${displayAddr(p.addr)}, College Park, MD 20740`;
      const q = parseQuery(typed);
      const hit = matchStreets(rows, q, 8).find((h) => h.street === a.street && h.zip === "20740");
      const found = hit && parcelsOnStreet(index, hit.street, q.number, q.unit).some((x) => x.acct === p.acct);
      if (!found) misses.push(p.addr);
    }
    expect(tried).toBeGreaterThan(5000);
    // Every numbered address must be reachable.
    expect(misses).toEqual([]);
  });
});
