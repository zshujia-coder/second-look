import { describe, expect, it } from "vitest";
import { GLOSSARY, GLOSSARY_ORDER } from "@/components/guide/glossary";
import { EMPTY, JOURNEY, TOURS, availableSteps, journeyForPath, parseState, reduce, shouldAutoOffer, shouldAutoStart, stepStatus, tourForPath, tourParam } from "@/components/guide/model";

const human = { webdriver: false, search: "" };
const robot = { webdriver: true, search: "" };

describe("guide journey", () => {
  it("has the four steps in order", () => {
    expect(JOURNEY.map((s) => s.id)).toEqual(["find", "verdict", "evidence", "appeal"]);
  });
  it("maps routes to steps", () => {
    expect(journeyForPath("/")).toBe("find");
    expect(journeyForPath("/home/20706/17020093997")).toBe("verdict");
    expect(journeyForPath("/appeal")).toBe("appeal");
    expect(journeyForPath("/method")).toBeNull();
    expect(tourForPath("/")).toBe("landing");
    expect(tourForPath("/home/20706/17020093997")).toBe("result");
    expect(tourForPath("/county")).toBeNull();
  });
  it("marks earlier steps done", () => {
    expect(stepStatus("find", "verdict")).toBe("done");
    expect(stepStatus("verdict", "verdict")).toBe("current");
    expect(stepStatus("appeal", "verdict")).toBe("todo");
  });
});

describe("guide persistence", () => {
  it("parses junk to EMPTY and keeps only tour flags", () => {
    expect(parseState(null)).toEqual(EMPTY);
    expect(parseState("{nope")).toEqual(EMPTY);
    const s = parseState(JSON.stringify({ offer: "dismissed", seen: ["landing", "bogus", "landing"], pending: "result", homes: { "20706/17020093997": {} }, last: { zip: "20706" } }));
    expect(s).toEqual({ offer: "dismissed", seen: ["landing"], pending: "result" });
    expect(JSON.stringify(s)).not.toMatch(/\d{11}/);
  });
  it("reduces", () => {
    let s = reduce(EMPTY, { type: "offer", value: "accepted" });
    s = reduce(s, { type: "pending", tour: "result" });
    s = reduce(s, { type: "seen", tour: "result" });
    expect(s).toEqual({ offer: "accepted", seen: ["result"], pending: null });
    expect(reduce(s, { type: "reset" })).toEqual(EMPTY);
  });
});

describe("tour never auto-opens in automation or with ?tour=0", () => {
  it("offer", () => {
    expect(shouldAutoOffer(human, EMPTY)).toBe(true);
    expect(shouldAutoOffer(robot, EMPTY)).toBe(false);
    expect(shouldAutoOffer({ webdriver: false, search: "?tour=0" }, EMPTY)).toBe(false);
    expect(shouldAutoOffer(human, { ...EMPTY, offer: "dismissed" })).toBe(false);
  });
  it("auto start", () => {
    const pending = { ...EMPTY, pending: "result" as const };
    expect(shouldAutoStart(human, pending, "result")).toBe(true);
    expect(shouldAutoStart(robot, pending, "result")).toBe(false);
    expect(shouldAutoStart({ webdriver: true, search: "?tour=1" }, EMPTY, "landing")).toBe(true);
    expect(shouldAutoStart({ webdriver: false, search: "?tour=0" }, pending, "result")).toBe(false);
    expect(shouldAutoStart({ webdriver: false, search: "?tour=1" }, EMPTY, "landing")).toBe(true);
    expect(tourParam("?tour=0")).toBe("off");
  });
  it("skips steps whose target is missing", () => {
    expect(availableSteps("result", (sel) => sel.includes("pa")).map((s) => s.id)).toEqual(["verdict"]);
    expect(TOURS.landing.length).toBe(3);
  });
});

describe("glossary", () => {
  it("every term has a plain definition with no figures", () => {
    for (const k of GLOSSARY_ORDER) {
      expect(GLOSSARY[k].def.length).toBeGreaterThan(40);
      expect(GLOSSARY[k].def).not.toMatch(/\$\d{1,3},\d{3}/);
    }
  });
});
