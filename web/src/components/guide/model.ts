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

export type Page = "landing" | "result" | "brief" | "other";
export function pageForPath(pathname: string): Page {
  if (pathname === "/") return "landing";
  if (RESULT_PATH.test(pathname)) return "result";
  if (/^\/brief\/\d{5}\/\d{6,14}\/?$/.test(pathname)) return "brief";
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
    body: "Use the box that says \u201cProperty address\u201d. Matches appear as you type. Nothing you type is stored.",
    doThis: "Start typing your address",
  },
  pick: {
    id: "pick",
    page: "landing",
    journey: "find",
    target: ['[data-guide="search-option"]', '[role="listbox"] [role="option"]:not([aria-disabled="true"])'],
    title: "Pick your home from the list",
    body: "Click your address in the list under the box. If you picked a street, its homes are listed next.",
    doThis: "Click your address",
  },
  verdict: {
    id: "verdict",
    page: "result",
    journey: "verdict",
    target: ['[data-guide="verdict"]', 'section[aria-labelledby="pa"]'],
    title: "This is the verdict",
    body: "Part A puts the state\u2019s value next to our independent estimate and its likely range.",
    doThis: "Read the headline in part A",
  },
  sales: {
    id: "sales",
    page: "result",
    journey: "sales",
    target: ['[data-guide="sales"]', 'section[aria-labelledby="pc"]'],
    title: "The real sales behind it",
    body: "Nearby homes that actually sold, each price moved to the date the state valued yours. Untick one and the median updates.",
    doThis: "Scroll down to part C",
  },
  sqft: {
    id: "sqft",
    page: "result",
    journey: "fix",
    target: ['[data-guide="sqft"]', "#sqft"],
    title: "Is your living area right?",
    body: "If the state\u2019s record has your square feet wrong, type your real finished living space here.",
    doThis: "Type your square feet in the box",
  },
  rerun: {
    id: "rerun",
    page: "result",
    journey: "fix",
    target: ['[data-guide="rerun"]', '[aria-labelledby="pd"] button[type="submit"]'],
    title: "Now re-run the estimate",
    body: "Our model re-prices the home with your number. The state\u2019s value never changes in a test.",
    doThis: "Click \u201cRe-run the estimate\u201d",
  },
  next: {
    id: "next",
    page: "result",
    journey: "appeal",
    target: ['[data-guide="next-step"]', 'section[aria-labelledby="pb"]'],
    title: "Your official next step and deadline",
    body: "Part B names the appeal that applies to this home, in the state\u2019s own words, and the date it closes.",
    doThis: "Scroll up to part B",
  },
  brief: {
    id: "brief",
    page: "result",
    journey: "appeal",
    target: ['[data-guide="brief"]', 'section[aria-labelledby="pf"] a[href^="/brief/"]'],
    title: "Print your evidence",
    body: "One page with your deadline at the top, the sales you kept and your route. Bring it to the assessment office.",
    doThis: "Click \u201cOpen my printable brief\u201d",
  },
  done: {
    id: "done",
    page: "brief",
    journey: "complete",
    target: [],
    title: "You\u2019re done",
    body: "Your brief is open. Press \u201cPrint my evidence\u201d to print it or save it as a PDF.",
    doThis: "",
  },
};

/* ------------------------------ the autopilot ("do it for me") ------------------------------ */

/**
 * Every live step has one button that performs the step the way a person would (types, clicks, scrolls),
 * visibly, and only ever after a click on that button. `then` says how the step ends:
 *  - "event": the action itself fires the real event that moves the machine on (typing, a click, a route change);
 *  - "explain": the guide scrolls, highlights and explains what is on screen, then offers "Next".
 */
export type AutoKind = "type" | "pick" | "scroll" | "fill" | "rerun" | "open";
export interface AutoDef {
  label: string;
  kind: AutoKind;
  then: "event" | "explain";
  /** The events the action produces in the browser, in order (used to prove the machine and the autopilot agree). */
  events: GuideEvent[];
}

/** The address the "type" autopilot enters: a real Bowie home, also the first example card. */
export const EXAMPLE_ADDRESS = "12404 Whitehall Dr";

export const AUTOPILOT: Record<Exclude<StepId, "done">, AutoDef> = {
  type: { label: "Type an example for me", kind: "type", then: "event", events: [{ type: "search-input", length: EXAMPLE_ADDRESS.length }, { type: "options", count: 1 }] },
  pick: { label: "Pick it for me", kind: "pick", then: "event", events: [{ type: "route", path: "/home/20715/17141671882" }] },
  verdict: { label: "Explain this", kind: "scroll", then: "explain", events: [{ type: "skip" }] },
  sales: { label: "Show me the sales", kind: "scroll", then: "explain", events: [{ type: "skip" }] },
  sqft: { label: "Try a different size for me", kind: "fill", then: "event", events: [{ type: "sqft-input" }] },
  rerun: { label: "Re-run it for me", kind: "rerun", then: "explain", events: [{ type: "skip" }] },
  next: { label: "Show my deadline", kind: "scroll", then: "explain", events: [{ type: "skip" }] },
  brief: { label: "Open my printable brief", kind: "open", then: "event", events: [{ type: "brief-open" }] },
};

/** The text as it is typed, one prefix per keystroke; with reduced motion, all at once. */
export function typeSequence(text: string, reducedMotion: boolean): string[] {
  if (reducedMotion) return [text];
  return Array.from({ length: text.length }, (_, i) => text.slice(0, i + 1));
}

/**
 * The "try a different size" figure: the record's living area 10% smaller, rounded to the nearest 10 sq ft.
 * With no living area on the record, the median size of the nearby sales (rounded the same way); else null.
 */
export function altSqft(record: number | null | undefined, compSqft: (number | null | undefined)[] = []): number | null {
  const r10 = (n: number) => Math.round(n / 10) * 10;
  if (record && record > 0) return r10(record * 0.9);
  const xs = compSqft.filter((n): n is number => typeof n === "number" && n > 0).sort((a, b) => a - b);
  if (!xs.length) return null;
  const m = xs.length % 2 ? xs[(xs.length - 1) / 2] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2;
  return r10(m);
}

/** What the result page tells the guide about itself (read from data attributes, so the copy matches the screen). */
export interface PageCtx {
  modeled: boolean;
  verdict?: string;
  state?: string;
  estimate?: string;
  range?: string;
  comps?: number;
  median?: string;
  sqft?: string;
  route?: string;
  deadline?: string;
  needsDate?: string;
  scenSqft?: string;
  scenValue?: string;
  scenChange?: string;
}

/** The step's body, specialised to what this page actually shows. */
export function stepBody(step: StepId, ctx: PageCtx | null): string {
  const d = STEPS[step].body;
  if (!ctx) return d;
  switch (step) {
    case "verdict":
      return ctx.modeled
        ? `Part A puts the state\u2019s value${ctx.state ? ` (${ctx.state})` : ""} next to our independent estimate${ctx.estimate ? ` (${ctx.estimate})` : ""} and its likely range.`
        : "Second Look has no estimate for this kind of property, so part A shows the state\u2019s value and the official routes still apply.";
    case "sales":
      return ctx.comps
        ? `${ctx.comps} nearby home${ctx.comps === 1 ? "" : "s"} that actually sold, each price moved to the date the state valued yours. Untick one and the median updates.`
        : "No comparable sales were found near this home. Part C says why.";
    case "sqft":
      return ctx.sqft
        ? `The state\u2019s record says ${ctx.sqft} sq ft. If that\u2019s wrong, type your real finished living space here.`
        : "The state\u2019s record has no living area for this home. Type your finished living space here.";
    case "next":
      return ctx.needsDate
        ? `First, one date from you: ${ctx.needsDate} Part B shows the box; the deadline appears once it\u2019s filled in.`
        : ctx.route
          ? `For this home: ${ctx.route}${ctx.deadline ? `, ${ctx.deadline}` : ""}. Part B explains it in the state\u2019s words.`
          : d;
    default:
      return d;
  }
}

/** What the guide says after it has done an "explain" step for you, from the numbers on screen. */
export function explainText(step: StepId, ctx: PageCtx | null): string {
  if (!ctx) return "";
  switch (step) {
    case "verdict":
      return ctx.modeled
        ? `\u201c${ctx.verdict ?? ""}\u201d The state values this home at ${ctx.state}; our estimate is ${ctx.estimate}${ctx.range ? `, likely between ${ctx.range}` : ""}.`
        : `\u201c${ctx.verdict ?? ""}\u201d The state\u2019s value is shown; there is no estimate to compare it with.`;
    case "sales":
      return ctx.comps
        ? `These ${ctx.comps} sales are the evidence. The median of the ones ticked is ${ctx.median ?? "shown under the table"}. Untick any that don\u2019t look like your home.`
        : "No nearby sales matched this home, so there is no median to compare.";
    case "rerun":
      return ctx.scenValue
        ? `With ${ctx.scenSqft} sq ft our estimate is ${ctx.scenValue} (${ctx.scenChange}). The state\u2019s value stays at ${ctx.state}.`
        : "The re-run didn\u2019t finish. Check the number in the box and try again.";
    case "next":
      return ctx.needsDate
        ? `The route depends on one date: ${ctx.needsDate} Type it in the highlighted box.`
        : `${ctx.route ?? "Your route"}${ctx.deadline ? `: ${ctx.deadline}` : ""}. The steps and the official form are right below it.`;
    default:
      return "";
  }
}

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
  return STEPS[p].page === page || page === "other" || page === "brief" ? p : s;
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

export type Action = { type: "open"; value: boolean } | { type: "event"; event: GuideEvent } | { type: "reset" } | { type: "start"; step: StepId };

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
    case "start":
      return { open: true, step: a.step };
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

/** This visit's own choice: hidden by the reader, or started by them (e.g. "New here? Let me walk you through it"). */
export type Session = "hidden" | "started" | null;

/** Is the live guide showing? */
export function guideVisible(env: Env, s: GuideState, session: Session | boolean = null): boolean {
  // The reader's own "hide" wins even over ?guide=1, for the rest of the visit; their own "start" wins over everything else.
  if (session === true || session === "hidden") return false;
  if (session === "started") return true;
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
  // The brief page only speaks once the reader got there through the guide.
  if (page === "brief") return step === "done" ? "done" : null;
  if (STEPS[step].page === page) return step;
  return page === "landing" ? "type" : "verdict";
}
