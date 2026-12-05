// Official next steps: a small deterministic decision tree. Every rule is quoted word for word
// from SDAT's own pages (saved in verify/sdat_pages/ and pipeline/raw/sdat_appeal/; a test checks
// each quote). Dates are Maryland calendar dates (America/New_York).
import type { RouteResult, RouteStep } from "./types";

export const APPEAL_URL = "https://dat.maryland.gov/realproperty/Pages/Assessment-Appeal-Process.aspx";
export const RIGHTS_URL = "https://dat.maryland.gov/realproperty/pages/bill-of-rights.aspx";
export const AREAS_URL = "https://dat.maryland.gov/realproperty/Pages/Prince-Georges-County-Reassessment-Areas.aspx";
export const PETITION_FORM_URL =
  "https://dat.maryland.gov/Documents/Accessible%20Documents/Real%20Property%20Miscellaneous%20Forms/Petition%20for%20Review%20or%20New%20Owner%20Appeal%20of%20Real%20Property_0726-A.pdf";
export const ONLINE_APPEAL_URL = "https://assessmentappeals.dat.maryland.gov/start.aspx";
export const SDAT_SEARCH_URL = "https://sdat.dat.maryland.gov/RealProperty/Pages/default.aspx";

export const Q = {
  notice: "Appeals must be filed within 45 days of the notice date.",
  petition:
    "You may file a petition for review by the first working day following January 1, for the two years your property is not valued at reassessment.",
  missed: "If you fail to respond to a Notice of Assessment within the required time frame, you may file a petition for the following year.",
  deed: "the deed transferring ownership must be recorded with the local jurisdiction’s land records.",
  purchase:
    "If you purchase a property and the property is transferred after January 1 but before July 1, you may file an appeal within 60 days of the transfer.",
  error:
    "To require the Department to review and correct any measurement, mathematical, clerical, or other technical error used in the valuation of the property.",
  areas: [
    "Area 1 Assessment effective January 1, 2025, and is reassessed again January 1, 2028",
    "Area 2 Assessment effective January 1, 2023, and is reassessed again January 1, 2026",
    "Area 3 Assessment effective January 1, 2024, and is reassessed again January 1, 2027",
  ],
} as const;

export const OFFICE = {
  name: "Prince George's County assessment office (SDAT)",
  address: "14735 Main Street, Suite 356B, Upper Marlboro, MD 20772",
  phone: "(301) 952-2500",
  hours: "8:30 to 4:30",
  source: AREAS_URL,
};

// ---------- calendar ----------
export function todayET(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
export function addDays(s: string, n: number): string {
  const [y, m, d] = s.split("-").map(Number);
  return iso(new Date(Date.UTC(y, m - 1, d + n)));
}
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
}
const dow = (s: string) => new Date(s + "T00:00:00Z").getUTCDay();
function nthWeekday(y: number, m: number, wd: number, n: number): string {
  const first = utc(y, m, 1).getUTCDay();
  return iso(utc(y, m, 1 + ((wd - first + 7) % 7) + 7 * (n - 1)));
}
function lastWeekday(y: number, m: number, wd: number): string {
  const last = utc(y, m + 1, 0);
  return iso(utc(y, m, last.getUTCDate() - ((last.getUTCDay() - wd + 7) % 7)));
}
function observed(s: string): string {
  const w = dow(s);
  return w === 6 ? addDays(s, -1) : w === 0 ? addDays(s, 1) : s;
}
/** Maryland state employee holidays that can fall near assessment deadlines (observed dates). */
export function stateHolidays(y: number): Set<string> {
  return new Set([
    observed(`${y}-01-01`),
    nthWeekday(y, 1, 1, 3),
    nthWeekday(y, 2, 1, 3),
    lastWeekday(y, 5, 1),
    observed(`${y}-06-19`),
    observed(`${y}-07-04`),
    nthWeekday(y, 9, 1, 1),
    nthWeekday(y, 10, 1, 2),
    observed(`${y}-11-11`),
    nthWeekday(y, 11, 4, 4),
    addDays(nthWeekday(y, 11, 4, 4), 1),
    observed(`${y}-12-25`),
    // next year's New Year's Day on a Saturday is observed on Friday, December 31 of this year
    ...(new Date(Date.UTC(y + 1, 0, 1)).getUTCDay() === 6 ? [`${y}-12-31`] : []),
    // General Election Day (even years): the Tuesday after the first Monday in November
    ...(y % 2 === 0 ? [addDays(nthWeekday(y, 11, 1, 1), 1)] : []),
  ]);
}
export function isWorkingDay(s: string): boolean {
  const w = dow(s);
  return w !== 0 && w !== 6 && !stateHolidays(Number(s.slice(0, 4))).has(s);
}
/** First working day following January 1 of `year`. 2027 -> 2027-01-04 (Jan 2-3 are a weekend). */
export function firstWorkingDayAfterJan1(year: number): string {
  let d = `${year}-01-02`;
  while (!isWorkingDay(d)) d = addDays(d, 1);
  return d;
}
const fmtLong = (s: string) =>
  new Date(s + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
export { fmtLong as formatDeadline };

export const TP_1_303_URL = "https://mgaleg.maryland.gov/mgawebsite/Laws/StatuteText?archived=false&article=gtp&enactments=false&section=1-303";
/**
 * Maryland Tax-Property §1-303(b): when the last day to perform an act relating to property tax falls on a
 * Saturday, Sunday or legal holiday (state or federal), the act is timely on the next day that is none of those.
 */
export function rollToBusinessDay(s: string): string {
  let d = s;
  while (!isWorkingDay(d)) d = addDays(d, 1);
  return d;
}
function rollNote(raw: string, dl: string, what: string): string | null {
  if (raw === dl) return null;
  const w = dow(raw);
  const why = w === 6 ? "a Saturday" : w === 0 ? "a Sunday" : "a legal holiday";
  return `${what} ends on ${fmtLong(raw)}, ${why}. Maryland Tax-Property §1-303 makes a filing on the next business day, ${fmtLong(dl)}, timely. Filing earlier is safer.`;
}

// ---------- decision tree ----------
export interface RouteFacts {
  /** date printed on a reassessment notice, if the owner has one */
  notice_date?: string | null;
  /** recorded transfer date, if the owner bought the home recently */
  purchase_date?: string | null;
}

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
function validDate(s: string | null | undefined): s is string {
  if (!s || !ISO_RE.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && iso(d) === s;
}

export function areaOf(valYear: number): number {
  return (((valYear - 2025) % 3) + 3) % 3 + 1;
}

export function routesFor(valDate: string | null, facts: RouteFacts = {}, today: string = todayET()): RouteResult {
  const ty = Number(today.slice(0, 4));
  const tm = Number(today.slice(5, 7));
  // the January 1 this season points at: in December 2026 that is January 1, 2027
  const nextJan1Year = tm >= 2 ? ty + 1 : ty;
  const conflicts: string[] = [];
  const steps: RouteStep[] = [];
  const valYear = valDate && validDate(valDate) ? Number(valDate.slice(0, 4)) : null;
  const area = valYear ? areaOf(valYear) : null;
  const areaQuote = area ? Q.areas[area - 1] : null;
  const reassessedThisCycle = valYear != null && valYear === nextJan1Year - 3;
  const notValuedThisCycle = valYear != null && (valYear === nextJan1Year - 1 || valYear === nextJan1Year - 2);

  // This home is reassessed every third January 1 counted from its value date.
  const reassessedIn = (y: number) => valYear != null && (y - valYear) % 3 === 0;
  // Petition for Review: due the first working day after Jan 1 of a year this home is NOT reassessed for.
  // Start with this season's; if that window has passed, take the next year's; then skip any year that is
  // this home's own reassessment year (that year's route is the notice appeal).
  let prYear = nextJan1Year;
  const prRolled = firstWorkingDayAfterJan1(prYear) < today;
  if (prRolled) prYear += 1;
  let prSkipped: number | null = null;
  while (reassessedIn(prYear)) {
    prSkipped = prYear;
    prYear += 1;
  }
  const prDeadline = firstWorkingDayAfterJan1(prYear);
  // the home's own reassessment that is current this season or next
  let homeReassess: number | null = null;
  if (valYear != null) for (homeReassess = valYear; homeReassess < nextJan1Year; homeReassess += 3);

  // 1. Notice appeal (homes reassessed this cycle)
  let ask: RouteResult["ask"] = { fact: null, question: null };
  const nd = facts.notice_date;
  // a real calendar date from 2000 on (a year like 0202 is a typing slip, not a notice)
  const plausible = (d: string | null | undefined): d is string => validDate(d) && Number(d.slice(0, 4)) >= 2000;
  if (nd != null && nd !== "" && !plausible(nd)) conflicts.push("The notice date isn't a real calendar date. Enter it as it is printed on the notice.");
  const ndOk = plausible(nd) ? nd : null;
  if (ndOk && ndOk > today) {
    conflicts.push("The notice date is in the future. Check the date printed on the notice.");
  }
  // a notice over a year old belongs to an earlier reassessment: flag it, and don't let it date (or close) this season's step
  const noticeStale = ndOk != null && ndOk <= today && daysBetween(ndOk, today) > 365;
  if (noticeStale)
    conflicts.push("That notice date is more than a year old, so it is likely from an earlier reassessment. Its 45-day window has passed; check for a newer notice.");
  const noticeUsable = ndOk && ndOk <= today && !noticeStale ? ndOk : null;
  if (reassessedThisCycle || noticeUsable) {
    const step: RouteStep = {
      id: "notice_appeal",
      name: "Appeal your reassessment notice",
      status: "needs_fact",
      deadline: null,
      deadline_label: "45 days from the date printed on your notice",
      days_left: null,
      rule_quote: Q.notice,
      rule_source: APPEAL_URL,
      how: "File online with the control number on your notice, or mail the appeal form that came with it to the assessment office.",
      form_url: null,
      file_url: ONLINE_APPEAL_URL,
      caution: null,
    };
    if (noticeUsable) {
      const raw = addDays(noticeUsable, 45);
      const dl = rollToBusinessDay(raw);
      step.deadline = dl;
      step.days_left = daysBetween(today, dl);
      step.deadline_label = fmtLong(dl);
      step.caution = rollNote(raw, dl, "The 45-day count");
      step.status = step.days_left >= 0 ? "applies" : "closed";
      if (step.days_left < 0) {
        step.caution = `The 45-day window for that notice closed on ${fmtLong(dl)}. ${Q.missed}`;
      }
      if (!reassessedThisCycle && valYear != null) {
        conflicts.push(
          `SDAT's open data shows this home's current value was set as of January 1, ${valYear}, so it is not in the group reassessed for January 1, ${nextJan1Year}. Check the year on your notice. If it is a new notice, the 45-day appeal applies; if not, the Petition for Review does. Confirm with the assessment office.`,
        );
      }
    } else {
      ask = { fact: "notice_date", question: "What date is printed on your assessment notice?" };
      step.caution = `Homes in Area ${area} are reassessed for January 1, ${nextJan1Year}. The new values are not public yet, so this page compares your current (January 1, ${valYear}) value.`;
    }
    steps.push(step);
  } else if (prSkipped != null && prSkipped > nextJan1Year) {
    // e.g. an Area 1 home in January 2027: its next chance is the notice for January 1, 2028
    steps.push({
      id: "notice_appeal",
      name: "Appeal your next reassessment notice",
      status: "possible",
      deadline: null,
      deadline_label: `45 days from the date printed on your notice for January 1, ${prSkipped} (SDAT mails these in late December ${prSkipped - 1})`,
      days_left: null,
      rule_quote: Q.notice,
      rule_source: APPEAL_URL,
      how: "When the notice arrives, file online with the control number on it, or mail the appeal form that comes with it to the assessment office.",
      form_url: null,
      file_url: ONLINE_APPEAL_URL,
      caution: `Homes in Area ${area} are reassessed for January 1, ${prSkipped}, so a Petition for Review isn't available for that year.`,
    });
  }

  // 2. Petition for Review (the two years a home is not valued at reassessment).
  // A home reassessed for the coming January 1 can't petition for that year: the notice appeal is its route,
  // and SDAT's own fallback ("you may file a petition for the following year") points at the next January.
  {
    const applies = notValuedThisCycle && prSkipped == null;
    const step: RouteStep = {
      id: "petition_for_review",
      name: "File a Petition for Review",
      status: applies ? "applies" : reassessedThisCycle ? "possible" : valYear == null ? "needs_fact" : "possible",
      deadline: prDeadline,
      deadline_label: fmtLong(prDeadline),
      days_left: daysBetween(today, prDeadline),
      rule_quote: Q.petition,
      rule_source: APPEAL_URL,
      how: "Fill in SDAT form 0726-A and mail it to the assessment office. You can ask for a written review instead of a hearing.",
      form_url: PETITION_FORM_URL,
      file_url: null,
      caution: prRolled && prSkipped == null && !reassessedIn(nextJan1Year) ? `This season's window closed on ${fmtLong(firstWorkingDayAfterJan1(nextJan1Year))}. The next one is shown.` : null,
    };
    // the year this home can't petition for: a skipped year, or this season's when the home is reassessed for it
    const notFor = prSkipped ?? (reassessedIn(nextJan1Year) ? nextJan1Year : null);
    if (notFor != null)
      step.caution = `Not for ${notFor}: this home is reassessed for January 1, ${notFor}, so the notice appeal is the route for that year. If you miss the 45-day notice appeal: "${Q.missed}"`;
    steps.push(step);
  }

  // 3. New owner appeal (transfers between January 1 and June 30)
  const pd = facts.purchase_date;
  if (pd != null && pd !== "") {
    if (!plausible(pd)) conflicts.push("The purchase date isn't a real calendar date. Use the date your deed was recorded (or the transfer date set by another instrument, if one does).");
    else if (pd > today) conflicts.push("The purchase date is in the future.");
    else {
      const m = Number(pd.slice(5, 7));
      const inWindow = m >= 1 && m <= 6 && pd.slice(5) !== "01-01";
      const raw = addDays(pd, 60);
      const dl = rollToBusinessDay(raw);
      const left = daysBetween(today, dl);
      steps.push({
        id: "new_owner_appeal",
        name: "Appeal as a new owner",
        status: !inWindow ? "not_applicable" : left >= 0 ? "applies" : "closed",
        deadline: inWindow ? dl : null,
        deadline_label: inWindow ? fmtLong(dl) : "Only for transfers after January 1 and before July 1",
        days_left: inWindow ? left : null,
        rule_quote: Q.purchase,
        rule_source: APPEAL_URL,
        how: "Use the same SDAT form 0726-A (it covers new-owner appeals) and mail it to the assessment office.",
        form_url: PETITION_FORM_URL,
        file_url: null,
        caution: inWindow
          ? left >= 0
            ? [rollNote(raw, dl, "The 60-day count"), `SDAT can only proceed once "${Q.deed}"`].filter(Boolean).join(" ")
            : `The 60-day window closed on ${fmtLong(dl)}.`
          : "This route is only for transfers after January 1 and before July 1, so it does not apply to your date.",
      });
    }
  }

  // 4. Ask for a review of a possible record error (no window stated on SDAT's page)
  steps.push({
    id: "error_review",
    name: "Ask the assessor to correct a record error",
    status: "possible",
    deadline: null,
    deadline_label: "SDAT's page states no deadline for this. Raise it now, alongside any appeal.",
    days_left: null,
    rule_quote: Q.error,
    rule_source: RIGHTS_URL,
    how: "If the record has a fact wrong (living area, bathrooms, a finished basement that isn't), write to or call the assessment office with your evidence and your account number. If you are also appealing, put the same evidence in the appeal.",
    form_url: null,
    file_url: null,
    caution: null,
  });

  // the most urgent open route leads: among routes that apply, the soonest deadline first
  const open = steps.filter((s) => s.status === "applies").sort((a, b) => (a.days_left ?? 1e9) - (b.days_left ?? 1e9));
  // nothing applies yet: lead with a route that is still open (never a closed one)
  const primary = open[0]?.id ?? steps.find((s) => s.status !== "closed" && s.status !== "not_applicable")?.id ?? (steps[0]?.id || null);
  if (valYear == null) {
    conflicts.push("This record has no valuation date, so the cycle can't be read from the data. Ask the assessment office which route applies.");
  } else if (!reassessedThisCycle && !notValuedThisCycle) {
    conflicts.push(`This record's value date (January 1, ${valYear}) is older than the current three-year cycle. The record may be stale; confirm the current value with SDAT.`);
  }
  return {
    as_of: today,
    cycle: {
      reassessed_for: homeReassess != null ? `${homeReassess}-01-01` : null,
      season_reassessment: `${nextJan1Year}-01-01`,
      area: area ? `Area ${area}` : null,
      area_quote: areaQuote,
      area_quote_note:
        areaQuote && Number((areaQuote.match(/reassessed again January 1, (\d{4})/) ?? [])[1]) < nextJan1Year
          ? "Quoted as SDAT's page states it today; the page has not been updated since that reassessment, so its dates are from the previous cycle. Use reassessed_for for this home's next reassessment."
          : null,
    },
    primary,
    steps,
    ask,
    conflicts,
    office: OFFICE,
  };
}
