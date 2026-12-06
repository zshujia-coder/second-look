import { describe, expect, it } from "vitest";
import { GLOSSARY, GLOSSARY_ORDER } from "@/components/guide/glossary";
import {
  AUTOPILOT,
  EXAMPLE_ADDRESS,
  altSqft,
  explainText,
  stepBody,
  typeSequence,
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
    expect(stepForPage("done", "result")).toBe("verdict"); // a revisit after finishing starts at the verdict
    expect(stepForPage("done", "brief")).toBe("done");
    expect(stepForPage("sales", "brief")).toBeNull();
    expect(pageForPath("/brief/20706/17020093997")).toBe("brief");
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

describe("autopilot: the guide does each step for you", () => {
  const LABELS: Record<string, string> = {
    type: "Type an example for me",
    pick: "Pick it for me",
    verdict: "Explain this",
    sales: "Show me the sales",
    sqft: "Try a different size for me",
    rerun: "Re-run it for me",
    next: "Show my deadline",
    brief: "Open my printable brief",
  };
  it("every live step has its button", () => {
    for (const id of STEP_ORDER.filter((s) => s !== "done")) expect(AUTOPILOT[id as Exclude<StepId, "done">].label).toBe(LABELS[id]);
  });
  it("the events each action produces move the machine to the following step", () => {
    const expected: Record<string, StepId> = { type: "pick", pick: "verdict", verdict: "sales", sales: "sqft", sqft: "rerun", rerun: "next", next: "brief", brief: "done" };
    for (const [from, to] of Object.entries(expected)) expect(run(from as StepId, AUTOPILOT[from as Exclude<StepId, "done">].events)).toBe(to);
  });
  it("walking the whole flow on autopilot alone ends at done", () => {
    let s: StepId = "type";
    for (let i = 0; i < 8; i++) s = run(s, AUTOPILOT[s as Exclude<StepId, "done">].events);
    expect(s).toBe("done");
  });
  it("types the example letter by letter, or all at once with reduced motion", () => {
    const seq = typeSequence(EXAMPLE_ADDRESS, false);
    expect(seq.length).toBe(EXAMPLE_ADDRESS.length);
    expect(seq[0]).toBe("1");
    expect(seq.at(-1)).toBe(EXAMPLE_ADDRESS);
    expect(typeSequence(EXAMPLE_ADDRESS, true)).toEqual([EXAMPLE_ADDRESS]);
    // the example is the first example card's home
    expect(AUTOPILOT.pick.events).toEqual([{ type: "route", path: "/home/20715/17141671882" }]);
  });
  it("tries a realistic alternative size: 10% smaller, rounded to 10 sq ft", () => {
    expect(altSqft(2000)).toBe(1800);
    expect(altSqft(1876)).toBe(1690);
    // no living area on the record: the nearby sales' median size, rounded
    expect(altSqft(null, [1500, 1712, null, 2100])).toBe(1710);
    expect(altSqft(null, [1500, 1700])).toBe(1600);
    expect(altSqft(null, [])).toBeNull();
    expect(altSqft(0, [null])).toBeNull();
  });
  it("its words read the numbers on the page, and fit a home without sales or estimate", () => {
    const ctx = { modeled: true, verdict: "The state's value looks high", state: "$450,000", estimate: "$400,000", range: "$370,000 and $430,000", comps: 5, median: "$405,000", sqft: "1,876", route: "Appeal the notice", deadline: "due by Jan 20, 2027", scenSqft: "1,690", scenValue: "$380,000", scenChange: "down $20,000 from the record" };
    expect(stepBody("verdict", ctx)).toContain("$450,000");
    expect(stepBody("sales", ctx)).toMatch(/^5 nearby homes/);
    expect(stepBody("sqft", ctx)).toContain("1,876 sq ft");
    expect(stepBody("next", ctx)).toContain("Appeal the notice, due by Jan 20, 2027");
    expect(explainText("verdict", ctx)).toContain("between $370,000 and $430,000");
    expect(explainText("sales", ctx)).toContain("$405,000");
    expect(explainText("rerun", ctx)).toBe("With 1,690 sq ft our estimate is $380,000 (down $20,000 from the record). The state\u2019s value stays at $450,000.");
    const bare = { modeled: false, verdict: "No independent estimate for this property", state: "$900,000", comps: 0 };
    expect(stepBody("verdict", bare)).toMatch(/no estimate/);
    expect(stepBody("sales", bare)).toMatch(/No comparable sales/);
    expect(stepBody("sqft", { modeled: true })).toMatch(/no living area/);
    expect(explainText("next", { modeled: true, needsDate: "What date is on your notice?" })).toContain("one date");
    expect(stepBody("type", null)).toBe(STEPS.type.body);
  });
  it("'New here?' starts the guide at the verdict, even with ?guide=0 or under automation", () => {
    const s = reduce({ open: false, step: "type" }, { type: "start", step: "verdict" });
    expect(s).toEqual({ open: true, step: "verdict" });
    expect(guideVisible(robot, s, "started")).toBe(true);
    expect(guideVisible({ webdriver: false, search: "?guide=0" }, s, "started")).toBe(true);
    expect(guideVisible(human, s, "hidden")).toBe(false);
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
