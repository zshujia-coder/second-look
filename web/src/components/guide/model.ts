/**
 * The guide's pure model: the four-step journey, the two tours, the persisted state and the rules
 * for when the tour may offer itself. React-free so vitest can test it in node.
 *
 * Nothing here holds a number, a rule or a deadline: every fact the guide shows comes from
 * public/data/meta.json at render time (see glossary.ts and the tour bodies in Tour.tsx).
 */

/* ------------------------------ the journey ------------------------------ */

export type JourneyId = "find" | "verdict" | "evidence" | "appeal";

export const JOURNEY: { id: JourneyId; label: string; short: string; hint: string }[] = [
  { id: "find", label: "Find your home", short: "Find", hint: "Type your street, pick it, then your house number." },
  { id: "verdict", label: "Read the verdict", short: "Verdict", hint: "The state's value next to our estimate and its range." },
  { id: "evidence", label: "Check the evidence", short: "Evidence", hint: "The nearby sales behind the estimate, and your packet." },
  { id: "appeal", label: "File the appeal", short: "Appeal", hint: "The right route for your home, the form and the deadline." },
];

export const journeyIndex = (id: JourneyId) => JOURNEY.findIndex((s) => s.id === id);

export function nextJourney(id: JourneyId): (typeof JOURNEY)[number] | null {
  return JOURNEY[journeyIndex(id) + 1] ?? null;
}

/** Which journey step a route belongs to; null = a reference page (evidence, map, method). */
export function journeyForPath(pathname: string): JourneyId | null {
  if (pathname === "/") return "find";
  if (/^\/home\/\d{5}\/\d{6,14}\/packet\/?$/.test(pathname)) return "evidence";
  if (/^\/home\/\d{5}\/\d{6,14}\/?$/.test(pathname)) return "verdict";
  return null;
}

export type StepStatus = "done" | "current" | "todo";

/** Done = visited and behind the current step, or visited at all once past it. "find" is done once a home is open. */
export function stepStatus(id: JourneyId, current: JourneyId, visited: readonly JourneyId[]): StepStatus {
  if (id === current) return "current";
  const i = journeyIndex(id);
  const c = journeyIndex(current);
  if (i < c) return "done";
  return visited.includes(id) ? "done" : "todo";
}

/* ------------------------------ persisted state ------------------------------ */

export const STORAGE_KEY = "secondlook.guide.v1";

export type HomeKey = `${string}/${string}`;
export const homeKey = (zip: string, acct: string): HomeKey => `${zip}/${acct}`;

export interface HomeProgress {
  visited: JourneyId[];
  checked: string[];
}

export interface GuideState {
  /** The first-visit offer: shown once, then never again whichever way it went. */
  offer: "accepted" | "dismissed" | null;
  /** Tours finished or closed. */
  seen: TourName[];
  /** A tour that should pick up on the next page (landing tour → result tour). */
  pending: TourName | null;
  /** The last home opened, for "continue where you left off". */
  last: { zip: string; acct: string } | null;
  homes: Record<string, HomeProgress>;
}

export const EMPTY: GuideState = { offer: null, seen: [], pending: null, last: null, homes: {} };

const TOUR_NAMES = ["landing", "result"] as const;
export type TourName = (typeof TOUR_NAMES)[number];
const isTour = (x: unknown): x is TourName => TOUR_NAMES.includes(x as TourName);
const isStep = (x: unknown): x is JourneyId => JOURNEY.some((s) => s.id === x);
const MAX_HOMES = 20;

/** Parse whatever is in localStorage; anything malformed falls back field by field to EMPTY. */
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
  const homes: Record<string, HomeProgress> = {};
  if (r.homes && typeof r.homes === "object") {
    for (const [k, v] of Object.entries(r.homes as Record<string, unknown>)) {
      if (!/^\d{5}\/\d{6,14}$/.test(k) || !v || typeof v !== "object") continue;
      const h = v as Record<string, unknown>;
      homes[k] = {
        visited: Array.isArray(h.visited) ? h.visited.filter(isStep) : [],
        checked: Array.isArray(h.checked) ? h.checked.filter((x): x is string => typeof x === "string").slice(0, 20) : [],
      };
    }
  }
  const last = r.last as Record<string, unknown> | null | undefined;
  return {
    offer: r.offer === "accepted" || r.offer === "dismissed" ? r.offer : null,
    seen: Array.isArray(r.seen) ? [...new Set(r.seen.filter(isTour))] : [],
    pending: isTour(r.pending) ? r.pending : null,
    last: last && typeof last.zip === "string" && typeof last.acct === "string" && /^\d{5}$/.test(last.zip) && /^\d{6,14}$/.test(last.acct) ? { zip: last.zip, acct: last.acct } : null,
    homes,
  };
}

export type Action =
  | { type: "offer"; value: "accepted" | "dismissed" }
  | { type: "seen"; tour: TourName }
  | { type: "pending"; tour: TourName | null }
  | { type: "open-home"; zip: string; acct: string }
  | { type: "visit"; zip: string; acct: string; step: JourneyId }
  | { type: "check"; zip: string; acct: string; item: string; on: boolean }
  | { type: "reset" };

const progress = (s: GuideState, k: string): HomeProgress => s.homes[k] ?? { visited: [], checked: [] };

/** Keep the most recently touched homes only, so storage stays small. */
function withHome(s: GuideState, k: string, h: HomeProgress): GuideState {
  const rest = Object.entries(s.homes).filter(([key]) => key !== k);
  const homes = Object.fromEntries([...rest.slice(-(MAX_HOMES - 1)), [k, h]]);
  return { ...s, homes };
}

export function reduce(s: GuideState, a: Action): GuideState {
  switch (a.type) {
    case "offer":
      return { ...s, offer: a.value };
    case "seen":
      return { ...s, seen: s.seen.includes(a.tour) ? s.seen : [...s.seen, a.tour], pending: s.pending === a.tour ? null : s.pending };
    case "pending":
      return { ...s, pending: a.tour };
    case "open-home": {
      const k = homeKey(a.zip, a.acct);
      const h = progress(s, k);
      const visited: JourneyId[] = h.visited.includes("find") ? h.visited : ["find", ...h.visited];
      return { ...withHome(s, k, { ...h, visited }), last: { zip: a.zip, acct: a.acct } };
    }
    case "visit": {
      const k = homeKey(a.zip, a.acct);
      const h = progress(s, k);
      if (h.visited.includes(a.step)) return s;
      return withHome(s, k, { ...h, visited: [...h.visited, a.step] });
    }
    case "check": {
      const k = homeKey(a.zip, a.acct);
      const h = progress(s, k);
      const has = h.checked.includes(a.item);
      if (has === a.on) return s;
      return withHome(s, k, { ...h, checked: a.on ? [...h.checked, a.item] : h.checked.filter((x) => x !== a.item) });
    }
    case "reset":
      return EMPTY;
  }
}

export const homeProgress = (s: GuideState, zip: string, acct: string) => progress(s, homeKey(zip, acct));

/* ------------------------------ when the tour may speak ------------------------------ */

export interface Env {
  /** navigator.webdriver: true under Playwright / Puppeteer / Selenium. */
  webdriver: boolean;
  /** location.search */
  search: string;
}

/** ?tour=0 silences the guide's own prompts; ?tour=1 starts the tour for this page. */
export function tourParam(search: string): "off" | "on" | null {
  const v = new URLSearchParams(search).get("tour");
  return v === "0" ? "off" : v === "1" ? "on" : null;
}

/**
 * The first-visit offer appears once per browser, never in automation (the demo-film capture and
 * the e2e suite run with navigator.webdriver = true), and never with ?tour=0.
 */
export function shouldAutoOffer(env: Env, s: GuideState): boolean {
  if (env.webdriver) return false;
  if (tourParam(env.search) !== null) return false;
  if (s.offer !== null) return false;
  return s.seen.length === 0;
}

/** A tour carried over from the previous page continues, unless ?tour=0. Always user-started, so automation may continue it. */
export function shouldContinue(env: Env, s: GuideState, tour: TourName): boolean {
  return s.pending === tour && tourParam(env.search) !== "off";
}

/* ------------------------------ tours ------------------------------ */

/** Targets are data-guide attributes (or ids) on the page; a step whose target is missing is skipped. */
export interface TourStepDef {
  id: string;
  target: string;
  title: string;
}

export const TOURS: Record<TourName, TourStepDef[]> = {
  landing: [
    { id: "search", target: '[data-guide="search"]', title: "Start with your street" },
    { id: "steps", target: '[data-guide="journey"]', title: "Four steps, about two minutes" },
    { id: "example", target: '[data-guide="example"]', title: "Or look at a real example first" },
  ],
  result: [
    { id: "verdict", target: '[data-guide="verdict"]', title: "The verdict" },
    { id: "gauge", target: '[data-guide="gauge"]', title: "State's value vs our estimate" },
    { id: "excess", target: '[data-guide="excess-tax"]', title: "What it could cost you a year" },
    { id: "whatif", target: '[data-guide="whatif"]', title: "Your own number" },
    { id: "comps", target: '[data-guide="comps"]', title: "The sales behind it" },
    { id: "packet", target: '[data-guide="packet"]', title: "Your evidence packet" },
    { id: "homestead", target: '[data-guide="homestead"]', title: "A separate check: the homestead credit" },
    { id: "deadline", target: '[data-guide="deadline"]', title: "How and by when to appeal" },
    { id: "checklist", target: '[data-guide="checklist"]', title: "Your checklist" },
  ],
};

/** The tour's steps that can actually be shown on this page. */
export function availableSteps(tour: TourName, has: (selector: string) => boolean): TourStepDef[] {
  return TOURS[tour].filter((s) => has(s.target));
}

/** Which tour belongs on a route. */
export function tourForPath(pathname: string): TourName | null {
  const j = journeyForPath(pathname);
  return j === "find" ? "landing" : j === "verdict" ? "result" : null;
}
