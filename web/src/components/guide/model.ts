/**
 * The LIVE guide's pure model: a step machine that advances on the reader's real actions
 * (typing, picking an option, a route change, a section scrolled into view, an edit, a click),
 * never on a "Next" button. React-free so vitest can test it in node.
 *
 * Storage holds the guide's own flags only (open/dismissed, the step reached): never an address,
 * account number or anything typed, so the footer's "stores nothing you type" holds.
 */

/* ------------------------------ the journey (progress bar) ------------------------------ */

export type JourneyId = "find" | "verdict" | "sales" | "fix" | "appeal";

export const JOURNEY: { id: JourneyId; label: string }[] = [
  { id: "find", label: "Find" },
  { id: "verdict", label: "Verdict" },
  { id: "sales", label: "Sales" },
  { id: "fix", label: "Fix a fact" },
  { id: "appeal", label: "Appeal" },
];

export const journeyIndex = (id: JourneyId) => JOURNEY.findIndex((s) => s.id === id);

export type StepStatus = "done" | "current" | "todo";
export function stepStatus(id: JourneyId, current: JourneyId | "complete"): StepStatus {
  if (current === "complete") return "done";
  const i = journeyIndex(id);
  const c = journeyIndex(current);
  return i === c ? "current" : i < c ? "done" : "todo";
}

export const RESULT_PATH = /^\/home\/\d{5}\/\d{6,14}\/?$/;

export type Page = "landing" | "result" | "other";
export function pageForPath(pathname: string): Page {
  if (pathname === "/") return "landing";
  if (RESULT_PATH.test(pathname)) return "result";
  return "other";
}

/* ------------------------------ the steps ------------------------------ */

export type StepId = "type" | "pick" | "verdict" | "sales" | "sqft" | "rerun" | "next" | "brief" | "done";

export const STEP_ORDER: StepId[] = ["type", "pick", "verdict", "sales", "sqft", "rerun", "next", "brief", "done"];

export interface StepDef {
  id: StepId;
  page: Page;
  journey: JourneyId | "complete";
  /** Mount point first, then a fallback that the film-capture selectors also rely on. */
  target: string[];
  title: string;
  body: string;
  /** What the reader does to move on, shown as a small hint. */
  doThis: string;
}

export const STEPS: Record<StepId, StepDef> = {
  type: {
    id: "type",
    page: "landing",
    journey: "find",
    target: ['[data-guide="search-input"]', '[data-guide="search"] input[role="combobox"]', 'input[role="combobox"]'],
    title: "Type your street and house number",
    body: "For example 12404 Whitehall Dr. Matches appear as you type; nothing you type is stored.",
    doThis: "Start typing",
  },
  pick: {
    id: "pick",
    page: "landing",
    journey: "find",
    target: ['[data-guide="search-option"]', '[role="listbox"] [role="option"]:not([aria-disabled="true"])'],
    title: "Pick your home from the list",
    body: "Click it, or use the arrow keys and Enter. The county flies to your home.",
    doThis: "Choose a match",
  },
  verdict: {
    id: "verdict",
    page: "result",
    journey: "verdict",
    target: ['[data-guide="verdict"]', 'section[aria-labelledby="pa"]'],
    title: "This is the verdict",
    body: "The state's value next to our independent estimate and its 80% range, at the date the state valued the home.",
    doThis: "Scroll down to the sales",
  },
  sales: {
    id: "sales",
    page: "result",
    journey: "sales",
    target: ['[data-guide="sales"]', 'section[aria-labelledby="pc"]'],
    title: "The real sales behind it",
    body: "Up to five nearby homes that actually sold, moved to the valuation date. Untick one and the median updates.",
    doThis: "Keep scrolling to test a fact",
  },
  sqft: {
    id: "sqft",
    page: "result",
    journey: "fix",
    target: ['[data-guide="sqft"]', "#sqft"],
    title: "Is your living area right?",
    body: "If the record has it wrong, type your real above-grade finished area here.",
    doThis: "Type your square feet",
  },
  rerun: {
    id: "rerun",
    page: "result",
    journey: "fix",
    target: ['[data-guide="rerun"]', '[aria-labelledby="pd"] button[type="submit"]'],
    title: "Now re-run the estimate",
    body: "Our model re-prices the home with your number. The state's value never moves in a test.",
    doThis: "Click Re-run the estimate",
  },
  next: {
    id: "next",
    page: "result",
    journey: "appeal",
    target: ['[data-guide="next-step"]', 'section[aria-labelledby="pb"]'],
    title: "Your official next step and deadline",
    body: "Which appeal applies to this home, in SDAT's words, and the date it closes.",
    doThis: "Read it, then scroll to the end",
  },
  brief: {
    id: "brief",
    page: "result",
    journey: "appeal",
    target: ['[data-guide="brief"]', 'section[aria-labelledby="pf"] a[href^="/brief/"]'],
    title: "Print your brief",
    body: "One page with your deadline at the top, the sales you kept and your route. Bring it to the assessment office.",
    doThis: "Open the printable brief",
  },
  done: {
    id: "done",
    page: "other",
    journey: "complete",
    target: [],
    title: "You're done",
    body: "Your brief is open. Print it or save it as a PDF.",
    doThis: "",
  },
};

/* ------------------------------ events and transitions ------------------------------ */

export type GuideEvent =
  | { type: "route"; path: string }
  | { type: "search-input"; length: number }
  | { type: "options"; count: number }
  | { type: "inview"; step: StepId }
  | { type: "sqft-input" }
  | { type: "rerun" }
  | { type: "brief-open" }
  | { type: "skip" }
  | { type: "back" };

const at = (s: StepId) => STEP_ORDER.indexOf(s);
const after = (s: StepId) => STEP_ORDER[Math.min(at(s) + 1, STEP_ORDER.length - 1)];
const before = (s: StepId, page: Page) => {
  const i = at(s) - 1;
  if (i < 0) return s;
  const p = STEP_ORDER[i];
  // Back never crosses pages: the landing steps can't be redone from a result page.
  return STEPS[p].page === page || page === "other" ? p : s;
};

/** The step machine. Events from the wrong page or out of order leave the step unchanged. */
export function advance(step: StepId, e: GuideEvent): StepId {
  switch (e.type) {
    case "route": {
      const page = pageForPath(e.path);
      if (page === "landing") return "type";
      if (page === "result") return STEPS[step].page === "result" ? step : "verdict";
      if (/^\/brief\//.test(e.path)) return "done";
      return step;
    }
    case "search-input":
      if (step === "type" && e.length >= 3) return "type"; // wait for options to appear
      if (step === "pick" && e.length === 0) return "type";
      return step;
    case "options":
      if (step === "type" && e.count > 0) return "pick";
      if (step === "pick" && e.count === 0) return "type";
      return step;
    case "inview":
      // Scrolling the NEXT step's target into view is the reader moving on.
      if (e.step === "sales" && step === "verdict") return "sales";
      if (e.step === "sqft" && step === "sales") return "sqft";
      if (e.step === "brief" && step === "next") return "brief";
      return step;
    case "sqft-input":
      return step === "sqft" || step === "sales" || step === "verdict" ? "rerun" : step;
    case "rerun":
      return step === "rerun" || step === "sqft" ? "next" : step;
    case "brief-open":
      return "done";
    case "skip":
      return after(step);
    case "back":
      return before(step, STEPS[step].page);
  }
}

/* ------------------------------ persisted state ------------------------------ */

export const STORAGE_KEY = "secondlook.guide.v3";

export interface GuideState {
  /** null = never answered (first visit: the guide is on). */
  open: boolean | null;
  step: StepId;
}

export const EMPTY: GuideState = { open: null, step: "type" };

export function parseState(raw: string | null | undefined): GuideState {
  if (!raw) return EMPTY;
  let o: unknown;
  try {
    o = JSON.parse(raw);
  } catch {
    return EMPTY;
  }
  if (!o || typeof o !== "object") return EMPTY;
  const r = o as Record<string, unknown>;
  return {
    open: typeof r.open === "boolean" ? r.open : null,
    step: STEP_ORDER.includes(r.step as StepId) ? (r.step as StepId) : "type",
  };
}

export type Action = { type: "open"; value: boolean } | { type: "event"; event: GuideEvent } | { type: "reset" };

export function reduce(s: GuideState, a: Action): GuideState {
  switch (a.type) {
    case "open":
      return s.open === a.value ? s : { ...s, open: a.value };
    case "event": {
      const step = advance(s.step, a.event);
      return step === s.step ? s : { ...s, step };
    }
    case "reset":
      return EMPTY;
  }
}

/* ------------------------------ when the guide may speak ------------------------------ */

export interface Env {
  /** navigator.webdriver: true under Playwright / Puppeteer / Selenium. */
  webdriver: boolean;
  /** location.search */
  search: string;
}

/** ?guide=1 (or the older ?tour=1) forces the guide on, even in automation; ?guide=0 / ?tour=0 silences it. */
export function guideParam(search: string): "off" | "on" | null {
  const q = new URLSearchParams(search);
  const v = q.get("guide") ?? q.get("tour");
  return v === "0" ? "off" : v === "1" ? "on" : null;
}

/** Is the live guide showing? */
export function guideVisible(env: Env, s: GuideState, hiddenThisSession = false): boolean {
  // The reader's own "hide" wins even over ?guide=1, for the rest of the visit.
  if (hiddenThisSession) return false;
  const p = guideParam(env.search);
  if (p === "on") return true;
  if (p === "off" || env.webdriver) return false;
  return s.open !== false;
}

/** May the small "Guide" re-open button show? Never in automation unless forced, never with ?guide=0. */
export function reopenVisible(env: Env): boolean {
  const p = guideParam(env.search);
  if (p === "on") return true;
  return !(p === "off" || env.webdriver);
}

/** The step to show on this page: a stored step from another page maps to this page's first step. */
export function stepForPage(step: StepId, page: Page): StepId | null {
  if (page === "other") return null;
  if (step === "done") return "done";
  if (STEPS[step].page === page) return step;
  return page === "landing" ? "type" : "verdict";
}
