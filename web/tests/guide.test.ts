import { describe, expect, it } from "vitest";
import { GLOSSARY, GLOSSARY_ORDER } from "@/components/guide/glossary";
import {
  EMPTY,
  JOURNEY,
  STEPS,
  STEP_ORDER,
  advance,
  guideParam,
  guideVisible,
  pageForPath,
  parseState,
  reduce,
  reopenVisible,
  stepForPage,
  stepStatus,
  type GuideEvent,
  type StepId,
} from "@/components/guide/model";

const human = { webdriver: false, search: "" };
const robot = { webdriver: true, search: "" };
const RESULT = "/home/20706/17020093997";
const run = (from: StepId, events: GuideEvent[]) => events.reduce(advance, from);

describe("journey", () => {
  it("has the five phases in order", () => {
    expect(JOURNEY.map((s) => s.id)).toEqual(["find", "verdict", "sales", "fix", "appeal"]);
  });
  it("maps routes to pages", () => {
    expect(pageForPath("/")).toBe("landing");
    expect(pageForPath(RESULT)).toBe("result");
    expect(pageForPath("/method")).toBe("other");
  });
  it("marks earlier phases done", () => {
    expect(stepStatus("find", "sales")).toBe("done");
    expect(stepStatus("sales", "sales")).toBe("current");
    expect(stepStatus("appeal", "sales")).toBe("todo");
    expect(stepStatus("appeal", "complete")).toBe("done");
  });
  it("every live step names a target, the film selectors among the fallbacks", () => {
    for (const id of STEP_ORDER.filter((s) => s !== "done")) expect(STEPS[id].target.length).toBeGreaterThan(0);
    expect(STEPS.type.target.join()).toContain('input[role="combobox"]');
    expect(STEPS.pick.target.join()).toContain('[role="option"]');
    expect(STEPS.verdict.target.join()).toContain('aria-labelledby="pa"');
    expect(STEPS.sales.target.join()).toContain('aria-labelledby="pc"');
    expect(STEPS.sqft.target.join()).toContain("#sqft");
    expect(STEPS.next.target.join()).toContain('aria-labelledby="pb"');
  });
});

describe("step machine advances on real actions", () => {
  it("landing: typing alone waits; options appearing → pick; list emptying → back to type", () => {
    expect(advance("type", { type: "search-input", length: 5 })).toBe("type");
    expect(advance("type", { type: "options", count: 0 })).toBe("type");
    expect(advance("type", { type: "options", count: 4 })).toBe("pick");
    expect(advance("pick", { type: "options", count: 0 })).toBe("type");
    expect(advance("pick", { type: "search-input", length: 0 })).toBe("type");
  });
  it("route change to a result page → verdict; back to / → type; brief → done", () => {
    expect(advance("pick", { type: "route", path: RESULT })).toBe("verdict");
    expect(advance("sqft", { type: "route", path: RESULT })).toBe("sqft");
    expect(advance("rerun", { type: "route", path: "/" })).toBe("type");
    expect(advance("brief", { type: "route", path: "/brief/20706/17020093997" })).toBe("done");
    expect(advance("sales", { type: "route", path: "/method" })).toBe("sales");
  });
  it("result: scroll → sales → sqft; typing → rerun; re-run click → next; brief in view → brief; open → done", () => {
    expect(
      run("verdict", [
        { type: "inview", step: "sales" },
        { type: "inview", step: "sqft" },
        { type: "sqft-input" },
        { type: "rerun" },
        { type: "inview", step: "brief" },
        { type: "brief-open" },
      ]),
    ).toBe("done");
  });
  it("ignores out-of-order events", () => {
    expect(advance("verdict", { type: "inview", step: "sqft" })).toBe("verdict");
    expect(advance("verdict", { type: "inview", step: "brief" })).toBe("verdict");
    expect(advance("type", { type: "rerun" })).toBe("type");
    expect(advance("next", { type: "sqft-input" })).toBe("next");
  });
  it("a reader who jumps straight to the sqft box is still moved on", () => {
    expect(advance("verdict", { type: "sqft-input" })).toBe("rerun");
    expect(advance("sqft", { type: "rerun" })).toBe("next");
  });
  it("skip and back", () => {
    expect(advance("verdict", { type: "skip" })).toBe("sales");
    expect(advance("brief", { type: "skip" })).toBe("done");
    expect(advance("sales", { type: "back" })).toBe("verdict");
    expect(advance("verdict", { type: "back" })).toBe("verdict"); // never back across pages
    expect(advance("type", { type: "back" })).toBe("type");
  });
  it("a stored step maps onto the page the reader is on", () => {
    expect(stepForPage("sqft", "landing")).toBe("type");
    expect(stepForPage("pick", "result")).toBe("verdict");
    expect(stepForPage("sqft", "result")).toBe("sqft");
    expect(stepForPage("done", "result")).toBe("done");
    expect(stepForPage("sales", "other")).toBeNull();
  });
});

describe("persistence holds flags only", () => {
  it("parses junk to EMPTY, drops anything else", () => {
    expect(parseState(null)).toEqual(EMPTY);
    expect(parseState("{nope")).toEqual(EMPTY);
    expect(parseState(JSON.stringify({ open: "yes", step: "bogus" }))).toEqual(EMPTY);
    const s = parseState(JSON.stringify({ open: false, step: "sqft", addr: "12404 WHITEHALL DR", acct: "17020093997", sqft: 2100 }));
    expect(s).toEqual({ open: false, step: "sqft" });
    expect(JSON.stringify(s)).not.toMatch(/\d{4,}|WHITEHALL/);
  });
  it("reduces open/event/reset", () => {
    let s = reduce(EMPTY, { type: "open", value: false });
    expect(s.open).toBe(false);
    s = reduce(s, { type: "event", event: { type: "options", count: 3 } });
    expect(s.step).toBe("pick");
    expect(reduce(s, { type: "event", event: { type: "options", count: 3 } })).toBe(s);
    expect(reduce(s, { type: "reset" })).toEqual(EMPTY);
  });
});

describe("automation and ?guide flags", () => {
  it("on by default for a first-time human, off once dismissed", () => {
    expect(guideVisible(human, EMPTY)).toBe(true);
    expect(guideVisible(human, { ...EMPTY, open: false })).toBe(false);
    expect(guideVisible(human, { ...EMPTY, open: true })).toBe(true);
  });
  it("never auto-starts under webdriver or with ?guide=0 / ?tour=0", () => {
    expect(guideVisible(robot, EMPTY)).toBe(false);
    expect(guideVisible({ webdriver: false, search: "?guide=0" }, EMPTY)).toBe(false);
    expect(guideVisible({ webdriver: false, search: "?tour=0" }, { ...EMPTY, open: true })).toBe(false);
    expect(reopenVisible(robot)).toBe(false);
    expect(reopenVisible({ webdriver: false, search: "?guide=0" })).toBe(false);
    expect(reopenVisible(human)).toBe(true);
  });
  it("?guide=1 forces it on, even under webdriver and after a dismissal", () => {
    expect(guideVisible({ webdriver: true, search: "?guide=1" }, { ...EMPTY, open: false })).toBe(true);
    expect(guideVisible({ webdriver: true, search: "?tour=1" }, EMPTY)).toBe(true);
    expect(reopenVisible({ webdriver: true, search: "?guide=1" })).toBe(true);
    // ...but the reader's own Hide wins for the rest of the visit.
    expect(guideVisible({ webdriver: true, search: "?guide=1" }, EMPTY, true)).toBe(false);
    expect(guideParam("?a=b&guide=1")).toBe("on");
    expect(guideParam("")).toBeNull();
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
