/**
 * The guide's pure model (ported from the Second Look v0 guide, slimmed for this site): the
 * four-step journey, the two opt-in tours, and the rules for when the tour may offer itself.
 * React-free so vitest can test it in node.
 *
 * Storage holds tour flags only (offer answered, tours seen, a tour handed to the next page):
 * never an address, account or anything typed, so the footer's "stores nothing you type" holds.
 */

export type JourneyId = "find" | "verdict" | "evidence" | "appeal";

export const JOURNEY: { id: JourneyId; label: string; href: string }[] = [
  { id: "find", label: "Find your home", href: "/" },
  { id: "verdict", label: "Read the verdict", href: "#pa" },
  { id: "evidence", label: "Check the sales", href: "#pc" },
  { id: "appeal", label: "Take the next step", href: "#pb" },
];

export const journeyIndex = (id: JourneyId) => JOURNEY.findIndex((s) => s.id === id);

export const RESULT_PATH = /^\/home\/\d{5}\/\d{6,14}\/?$/;

/** Which journey step a route belongs to; null = a reference page. */
export function journeyForPath(pathname: string): JourneyId | null {
  if (pathname === "/") return "find";
  if (RESULT_PATH.test(pathname)) return "verdict";
  if (pathname === "/appeal" || pathname === "/appeal/") return "appeal";
  return null;
}

export type StepStatus = "done" | "current" | "todo";

export function stepStatus(id: JourneyId, current: JourneyId): StepStatus {
  const i = journeyIndex(id);
  const c = journeyIndex(current);
  return i === c ? "current" : i < c ? "done" : "todo";
}

/* ------------------------------ persisted state ------------------------------ */

export const STORAGE_KEY = "secondlook.guide.v2";

const TOUR_NAMES = ["landing", "result"] as const;
export type TourName = (typeof TOUR_NAMES)[number];
const isTour = (x: unknown): x is TourName => TOUR_NAMES.includes(x as TourName);

export interface GuideState {
  offer: "accepted" | "dismissed" | null;
  seen: TourName[];
  pending: TourName | null;
}

export const EMPTY: GuideState = { offer: null, seen: [], pending: null };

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
    offer: r.offer === "accepted" || r.offer === "dismissed" ? r.offer : null,
    seen: Array.isArray(r.seen) ? [...new Set(r.seen.filter(isTour))] : [],
    pending: isTour(r.pending) ? r.pending : null,
  };
}

export type Action =
  | { type: "offer"; value: "accepted" | "dismissed" }
  | { type: "seen"; tour: TourName }
  | { type: "pending"; tour: TourName | null }
  | { type: "reset" };

export function reduce(s: GuideState, a: Action): GuideState {
  switch (a.type) {
    case "offer":
      return s.offer === a.value ? s : { ...s, offer: a.value };
    case "seen":
      return { ...s, seen: s.seen.includes(a.tour) ? s.seen : [...s.seen, a.tour], pending: s.pending === a.tour ? null : s.pending };
    case "pending":
      return s.pending === a.tour ? s : { ...s, pending: a.tour };
    case "reset":
      return EMPTY;
  }
}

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

/** The first-visit offer: once per browser, never in automation, never with ?tour=0 (or ?tour=1, which starts it outright). */
export function shouldAutoOffer(env: Env, s: GuideState): boolean {
  if (env.webdriver) return false;
  if (tourParam(env.search) !== null) return false;
  if (s.offer !== null) return false;
  return s.seen.length === 0;
}

/** Should a tour start by itself? Only on an explicit ?tour=1 (allowed in automation, for filming) or a hand-off from the previous page (never in automation, never with ?tour=0). */
export function shouldAutoStart(env: Env, s: GuideState, tour: TourName): boolean {
  const p = tourParam(env.search);
  if (p === "on") return true;
  if (env.webdriver || p === "off") return false;
  return s.pending === tour;
}

/* ------------------------------ tours ------------------------------ */

export interface TourStepDef {
  id: string;
  target: string;
  title: string;
  body: string;
}

export const TOURS: Record<TourName, TourStepDef[]> = {
  landing: [
    { id: "search", target: '[data-guide="search"]', title: "Start with your address", body: "Type a house number and street. Pick your home from the list and the county flies to it." },
    { id: "journey", target: '[data-guide="journey"]', title: "Four steps, about two minutes", body: "Find your home, read the verdict, check the sales behind it, then take the official next step with its deadline." },
    { id: "example", target: '[data-guide="example"]', title: "Or start from a real example", body: "Each example is a real county home: one valued above our range, one close call, one reassessed this winter." },
  ],
  result: [
    { id: "next", target: ".next-strip", title: "Your next step, first", body: "The official route for this home and how many days are left. It links to part B." },
    { id: "verdict", target: 'section[aria-labelledby="pa"]', title: "The verdict", body: "The state's value against our estimate and its 80% range, at the date the state valued the home." },
    { id: "route", target: 'section[aria-labelledby="pb"]', title: "The route and its deadline", body: "Which appeal applies, in SDAT's words, and the date it closes. Add your notice date if you have it." },
    { id: "sales", target: 'section[aria-labelledby="pc"]', title: "The sales behind it", body: "Up to five real nearby sales, moved to the valuation date. Untick one and the median updates." },
    { id: "test", target: 'section[aria-labelledby="pd"]', title: "Test a fact", body: "If the record has your living area wrong, re-run the model with yours. The state's value never moves in a test." },
    { id: "take", target: 'section[aria-labelledby="pf"]', title: "Take it with you", body: "A printable brief with your deadline at the top, to bring to the assessment office." },
  ],
};

export function availableSteps(tour: TourName, has: (selector: string) => boolean): TourStepDef[] {
  return TOURS[tour].filter((s) => has(s.target));
}

export function tourForPath(pathname: string): TourName | null {
  const j = journeyForPath(pathname);
  return j === "find" ? "landing" : j === "verdict" ? "result" : null;
}
