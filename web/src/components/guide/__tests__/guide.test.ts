import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { meta, streets } from "@/lib/__tests__/real";
import { GLOSSARY_ORDER, define } from "../glossary";
import {
  EMPTY,
  JOURNEY,
  STORAGE_KEY,
  TOURS,
  availableSteps,
  homeProgress,
  journeyForPath,
  nextJourney,
  parseState,
  reduce,
  shouldAutoOffer,
  shouldContinue,
  stepStatus,
  tourForPath,
  tourParam,
  type GuideState,
} from "../model";

const human = { webdriver: false, search: "" };
const robot = { webdriver: true, search: "" };

describe("journey", () => {
  it("has the four steps in order", () => {
    expect(JOURNEY.map((s) => s.id)).toEqual(["find", "verdict", "evidence", "appeal"]);
    expect(nextJourney("find")?.id).toBe("verdict");
    expect(nextJourney("appeal")).toBeNull();
  });

  it("maps routes to steps", () => {
    expect(journeyForPath("/")).toBe("find");
    expect(journeyForPath("/home/20740/21234567890")).toBe("verdict");
    expect(journeyForPath("/home/20740/21234567890/packet")).toBe("evidence");
    expect(journeyForPath("/evidence")).toBeNull();
    expect(journeyForPath("/map")).toBeNull();
    expect(journeyForPath("/home/2074/1")).toBeNull();
    expect(tourForPath("/")).toBe("landing");
    expect(tourForPath("/home/20740/21234567890")).toBe("result");
    expect(tourForPath("/home/20740/21234567890/packet")).toBeNull();
  });

  it("marks steps done, current and to do", () => {
    expect(stepStatus("find", "verdict", [])).toBe("done");
    expect(stepStatus("verdict", "verdict", [])).toBe("current");
    expect(stepStatus("appeal", "verdict", [])).toBe("todo");
    // visited later steps stay done when the reader scrolls back up
    expect(stepStatus("appeal", "verdict", ["appeal"])).toBe("done");
  });
});

describe("persistence", () => {
  it("round-trips through JSON", () => {
    let s: GuideState = EMPTY;
    s = reduce(s, { type: "offer", value: "dismissed" });
    s = reduce(s, { type: "open-home", zip: "20740", acct: "21234567890" });
    s = reduce(s, { type: "visit", zip: "20740", acct: "21234567890", step: "evidence" });
    s = reduce(s, { type: "check", zip: "20740", acct: "21234567890", item: "packet", on: true });
    s = reduce(s, { type: "seen", tour: "result" });
    const back = parseState(JSON.stringify(s));
    expect(back).toEqual(s);
    expect(homeProgress(back, "20740", "21234567890")).toEqual({ visited: ["find", "evidence"], checked: ["packet"] });
    expect(back.last).toEqual({ zip: "20740", acct: "21234567890" });
    expect(STORAGE_KEY).toMatch(/^secondlook\.guide\.v\d+$/);
  });

  it("survives garbage in storage", () => {
    for (const raw of [null, "", "not json", "[]", "42", '{"offer":"maybe","seen":["x",1],"homes":{"bad":{},"20740/123":"x"},"last":{"zip":"x"}}']) {
      const s = parseState(raw);
      expect(s.offer).toBeNull();
      expect(s.seen).toEqual([]);
      expect(s.homes).toEqual({});
      expect(s.last).toBeNull();
    }
  });

  it("is idempotent and returns the same object when nothing changes", () => {
    const s = reduce(EMPTY, { type: "visit", zip: "20740", acct: "21234567890", step: "verdict" });
    expect(reduce(s, { type: "visit", zip: "20740", acct: "21234567890", step: "verdict" })).toBe(s);
    const c = reduce(s, { type: "check", zip: "20740", acct: "21234567890", item: "form", on: true });
    expect(reduce(c, { type: "check", zip: "20740", acct: "21234567890", item: "form", on: true })).toBe(c);
    const off = reduce(c, { type: "check", zip: "20740", acct: "21234567890", item: "form", on: false });
    expect(homeProgress(off, "20740", "21234567890").checked).toEqual([]);
  });

  it("keeps only the 20 most recent homes", () => {
    let s: GuideState = EMPTY;
    for (let i = 0; i < 30; i++) s = reduce(s, { type: "open-home", zip: "20740", acct: String(10000000000 + i) });
    expect(Object.keys(s.homes)).toHaveLength(20);
    expect(s.homes["20740/10000000029"]).toBeDefined();
    expect(s.homes["20740/10000000000"]).toBeUndefined();
  });

  it("clears a pending hand-over once that tour is seen", () => {
    let s = reduce(EMPTY, { type: "pending", tour: "result" });
    expect(shouldContinue(human, s, "result")).toBe(true);
    s = reduce(s, { type: "seen", tour: "result" });
    expect(s.pending).toBeNull();
  });
});

describe("auto-offer", () => {
  it("offers once to a first-time visitor", () => {
    expect(shouldAutoOffer(human, EMPTY)).toBe(true);
    expect(shouldAutoOffer(human, reduce(EMPTY, { type: "offer", value: "dismissed" }))).toBe(false);
    expect(shouldAutoOffer(human, reduce(EMPTY, { type: "offer", value: "accepted" }))).toBe(false);
    expect(shouldAutoOffer(human, reduce(EMPTY, { type: "seen", tour: "landing" }))).toBe(false);
  });

  it("never offers under automation (navigator.webdriver) or with ?tour=0", () => {
    expect(shouldAutoOffer(robot, EMPTY)).toBe(false);
    expect(shouldAutoOffer({ webdriver: false, search: "?tour=0" }, EMPTY)).toBe(false);
    expect(shouldAutoOffer({ webdriver: false, search: "?example=1&tour=0" }, EMPTY)).toBe(false);
    expect(tourParam("?tour=1")).toBe("on");
    expect(tourParam("?tour=0")).toBe("off");
    expect(tourParam("?example=1")).toBeNull();
  });

  it("?tour=0 also stops a carried-over tour", () => {
    const s = reduce(EMPTY, { type: "pending", tour: "result" });
    expect(shouldContinue({ webdriver: false, search: "?tour=0" }, s, "result")).toBe(false);
    expect(shouldContinue(human, s, "landing")).toBe(false);
  });
});

describe("tours", () => {
  it("skips steps whose target is not on the page", () => {
    const present = new Set(['[data-guide="verdict"]', '[data-guide="deadline"]']);
    expect(availableSteps("result", (sel) => present.has(sel)).map((s) => s.id)).toEqual(["verdict", "deadline"]);
    expect(availableSteps("landing", () => false)).toEqual([]);
  });

  it("targets only data-guide hooks, each once", () => {
    for (const steps of Object.values(TOURS)) {
      const t = steps.map((s) => s.target);
      expect(new Set(t).size).toBe(t.length);
      for (const sel of t) expect(sel).toMatch(/^\[data-guide="[a-z-]+"\]$/);
    }
  });

  it("every tour target exists in the source it points at", () => {
    // A renamed hook would silently drop a step; fail here instead.
    const src = path.resolve(import.meta.dirname, "../../..");
    const files = ["components/result/ResultView.tsx", "components/search/AddressSearch.tsx", "components/guide/Journey.tsx", "components/guide/AppealChecklist.tsx"].map((f) =>
      fs.readFileSync(path.join(src, f), "utf8"),
    );
    const all = files.join("\n");
    for (const steps of Object.values(TOURS))
      for (const s of steps) {
        const hook = s.target.match(/"(.+)"/)![1];
        expect(all, `data-guide="${hook}"`).toContain(`data-guide="${hook}"`);
      }
  });
});

describe("glossary", () => {
  const m = meta();

  it("defines every term from meta.json without holes", () => {
    for (const k of GLOSSARY_ORDER) {
      const d = define(k, m);
      expect(d.term.length).toBeGreaterThan(1);
      expect(d.def.length).toBeGreaterThan(40);
      expect(d.def).not.toMatch(/undefined|NaN|null|\[object/);
    }
  });

  it("still reads when meta.json is missing, dropping the figures instead of guessing", () => {
    for (const k of GLOSSARY_ORDER) {
      const d = define(k, null);
      expect(d.def).not.toMatch(/undefined|NaN|null/);
      expect(d.def).not.toMatch(/\d{2,}%/);
    }
  });

  it("quotes the figures and rules from meta.json", () => {
    const iv = m.backtest!.interval!;
    expect(define("range", m).term).toBe(`${Math.round(iv.nominal! * 100)}% range`);
    expect(define("range", m).def).toContain(`${Math.round(iv.empirical_coverage! * 100)}%`);
    expect(define("ratio", m).def).toContain(m.backtest!.flag!.threshold_flag2!.toFixed(3));
    expect(define("homestead", m).def).toContain(`${m.tax!.homestead_cap_pct}%`);
    const petition = m.tax!.appeal!.routes!.find((r) => /petition/i.test(r.name))!;
    expect(define("petition", m).def).toContain(petition.deadline_rule);
    expect(define("comps", m).def).toContain(m.comps!.rule);
  });

  it("the search example street is a real Prince George's County street in that zip", () => {
    const rows = streets().rows;
    expect(rows.some(([s, z]) => s === "BALTIMORE AVE" && z === "20740")).toBe(true);
  });
});
