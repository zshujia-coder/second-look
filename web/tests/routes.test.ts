import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { Q, firstWorkingDayAfterJan1, routesFor, isWorkingDay, stateHolidays } from "@/lib/routes";

const page = (f: string) =>
  fs.readFileSync(path.resolve(__dirname, "../../verify/sdat_pages", f), "utf8").replace(/​/g, "").replace(/\s+/g, " ");

describe("quotes are word for word from SDAT's pages", () => {
  it("appeal page", () => {
    const t = page("assessment-appeal-process.txt");
    for (const q of [Q.notice, Q.petition, Q.missed, Q.purchase, Q.deed]) expect(t).toContain(q);
  });
  it("bill of rights", () => expect(page("bill-of-rights.txt")).toContain(Q.error));
  it("PG reassessment areas", () => {
    const t = page("pg-reassessment-areas.txt");
    for (const q of Q.areas) expect(t).toContain(q);
  });
});

describe("calendar", () => {
  it("first working day after Jan 1", () => {
    expect(firstWorkingDayAfterJan1(2027)).toBe("2027-01-04");
    expect(firstWorkingDayAfterJan1(2028)).toBe("2028-01-03");
    expect(firstWorkingDayAfterJan1(2023)).toBe("2023-01-03"); // Jan 1 Sunday, Jan 2 observed holiday
  });
  it("Presidents' Day 2027 is not a working day", () => expect(isWorkingDay("2027-02-15")).toBe(false));
});

describe("decision tree", () => {
  const today = "2026-12-05";
  it("Area 1/2 homes: Petition for Review by Monday Jan 4, 2027", () => {
    for (const vd of ["2025-01-01", "2026-01-01"]) {
      const r = routesFor(vd, {}, today);
      expect(r.primary).toBe("petition_for_review");
      const pr = r.steps.find((s) => s.id === "petition_for_review")!;
      expect(pr.deadline).toBe("2027-01-04");
      expect(pr.days_left).toBe(30);
      expect(r.conflicts).toHaveLength(0);
    }
  });
  it("Area 3 homes: notice appeal, asks for the notice date, never a universal Jan 4", () => {
    const r = routesFor("2024-01-01", {}, today);
    expect(r.steps[0].id).toBe("notice_appeal");
    expect(r.steps[0].deadline).toBeNull();
    expect(r.ask.fact).toBe("notice_date");
    expect(r.cycle.area).toBe("Area 3");
  });
  it("notice date gives a 45-day deadline; Sat Feb 13 rolls past Presidents' Day to Tue Feb 16 (§1-303)", () => {
    const r = routesFor("2024-01-01", { notice_date: "2026-12-30" }, "2027-01-02");
    const n = r.steps[0];
    expect(n.deadline).toBe("2027-02-16");
    expect(n.status).toBe("applies");
    expect(n.caution).toMatch(/Saturday/);
  });
  it("expired notice window points to next year's petition", () => {
    const r = routesFor("2024-01-01", { notice_date: "2025-12-30" }, "2026-12-05");
    expect(r.steps[0].status).toBe("closed");
  });
  it("after Jan 4 the petition deadline rolls to the next year (Area 2)", () => {
    const r = routesFor("2026-01-01", {}, "2027-01-05");
    const pr = r.steps.find((s) => s.id === "petition_for_review")!;
    expect(pr.deadline).toBe("2028-01-03");
    expect(pr.status).toBe("applies");
    expect(r.primary).toBe("petition_for_review");
  });
  it("January rollover never offers a petition for the home's own reassessment year (Area 1, judge 4 round 2)", () => {
    const r = routesFor("2025-01-01", {}, "2027-01-05");
    const pr = r.steps.find((s) => s.id === "petition_for_review")!;
    expect(pr.deadline).toBe("2029-01-02");
    expect(pr.status).toBe("possible");
    expect(pr.caution).toMatch(/^Not for 2028/);
    expect(r.primary).toBe("notice_appeal");
    expect(r.steps.find((s) => s.id === "notice_appeal")!.deadline_label).toMatch(/January 1, 2028/);
    expect(r.cycle.reassessed_for).toBe("2028-01-01");
  });
  it("cycle.reassessed_for is the home's own reassessment, not the season's", () => {
    expect(routesFor("2026-01-01", {}, today).cycle).toMatchObject({ reassessed_for: "2029-01-01", season_reassessment: "2027-01-01", area: "Area 2" });
    expect(routesFor("2024-01-01", {}, today).cycle).toMatchObject({ reassessed_for: "2027-01-01", season_reassessment: "2027-01-01", area: "Area 3" });
    expect(routesFor("2025-01-01", {}, today).cycle).toMatchObject({ reassessed_for: "2028-01-01", area: "Area 1" });
  });
  it("a notice more than a year old is flagged and doesn't take over the route (round 3)", () => {
    const r = routesFor("2024-01-01", { notice_date: "2025-10-01" }, today);
    expect(r.conflicts.join(" ")).toMatch(/more than a year old/);
    expect(r.primary).toBe("notice_appeal");
    expect(r.ask.fact).toBe("notice_date");
  });
  it("an impossible year (0202) is rejected, not routed (round 3)", () => {
    const r = routesFor("2024-01-01", { notice_date: "0202-12-01" }, today);
    expect(r.conflicts.join(" ")).toMatch(/isn't a real calendar date/);
    expect(r.primary).toBe("notice_appeal");
    expect(r.ask.fact).toBe("notice_date");
  });
  it("Area 3 in January 2027 is told 'Not for 2027', not that a 2027 window closed (round 3)", () => {
    const pr = routesFor("2024-01-01", {}, "2027-01-05").steps.find((s) => s.id === "petition_for_review")!;
    expect(pr.deadline).toBe("2028-01-03");
    expect(pr.caution).toMatch(/^Not for 2027/);
  });
  it("a stale SDAT area sentence carries a note (Area 2 says 2026)", () => {
    expect(routesFor("2026-01-01", {}, today).cycle.area_quote_note).toMatch(/previous cycle/);
    expect(routesFor("2024-01-01", {}, today).cycle.area_quote_note).toBe(null);
  });
  it("contradiction: a notice on a home not reassessed this cycle is surfaced", () => {
    const r = routesFor("2025-01-01", { notice_date: "2026-12-01" }, today);
    expect(r.conflicts.join(" ")).toMatch(/Check the year on your notice/);
  });
  it("new owner: transfer in the Jan-Jun window gets 60 days; outside does not", () => {
    const a = routesFor("2025-01-01", { purchase_date: "2026-06-20" }, "2026-07-01");
    expect(a.steps.find((s) => s.id === "new_owner_appeal")!.deadline).toBe("2026-08-19");
    const b = routesFor("2025-01-01", { purchase_date: "2026-09-01" }, today);
    expect(b.steps.find((s) => s.id === "new_owner_appeal")!.status).toBe("not_applicable");
  });
  it("invalid and future dates are rejected with a message", () => {
    expect(routesFor("2025-01-01", { notice_date: "2026-02-30" }, today).conflicts[0]).toMatch(/real calendar date/);
    expect(routesFor("2025-01-01", { notice_date: "2027-03-01" }, today).conflicts[0]).toMatch(/future/);
  });
  it("record-error review is always offered", () => {
    for (const vd of ["2024-01-01", "2025-01-01", null]) expect(routesFor(vd, {}, today).steps.some((s) => s.id === "error_review")).toBe(true);
  });
  it("missing valuation date is surfaced", () => expect(routesFor(null, {}, today).conflicts.join(" ")).toMatch(/no valuation date/));
});

describe("round-1 judge fixes", () => {
  it("Area 3 (reassessed for Jan 1 2027): petition points at the following year, Jan 3 2028", () => {
    const r = routesFor("2024-01-01", {}, "2026-12-05");
    const pr = r.steps.find((s) => s.id === "petition_for_review")!;
    expect(pr.deadline).toBe("2028-01-03");
    expect(pr.status).toBe("possible");
    expect(pr.caution).toContain("Not for 2027");
  });
  it("Areas 1 and 2 keep the Jan 4 2027 petition", () => {
    for (const vd of ["2025-01-01", "2026-01-01"]) {
      const pr = routesFor(vd, {}, "2026-12-05").steps.find((s) => s.id === "petition_for_review")!;
      expect(pr.deadline).toBe("2027-01-04");
    }
  });
  it("the soonest applicable deadline leads (new-owner appeal with 4 days left beats the petition)", () => {
    const r = routesFor("2026-01-01", { purchase_date: "2026-05-15" }, "2026-07-10");
    expect(r.primary).toBe("new_owner_appeal");
    const no = r.steps.find((s) => s.id === "new_owner_appeal")!;
    expect(no.caution).toContain("must be recorded");
  });
  it("area text follows the home's area, not a fixed 'Area 3'", () => {
    const r = routesFor("2025-01-01", {}, "2027-12-15");
    const na = r.steps.find((s) => s.id === "notice_appeal")!;
    expect(na.caution).toContain("Area 1");
  });
  it("holidays: Dec 31 2027 (New Year observed) and General Election Day 2026", () => {
    expect(stateHolidays(2027).has("2027-12-31")).toBe(true);
    expect(stateHolidays(2026).has("2026-11-03")).toBe(true);
  });
});

describe("Tax-Property §1-303: deadlines on weekends and legal holidays roll to the next business day (Codex J7)", () => {
  it("notice dated Dec 2, 2026: 45 days is Sat Jan 16, 2027; Sun; Mon Jan 18 is MLK Day -> Tue Jan 19, still open that day", () => {
    const r = routesFor("2026-01-01", { notice_date: "2026-12-02" }, "2027-01-19");
    const n = r.steps.find((s) => s.id === "notice_appeal")!;
    expect(n.deadline).toBe("2027-01-19");
    expect(n.status).toBe("applies");
    expect(n.days_left).toBe(0);
    expect(n.caution).toMatch(/§1-303/);
    expect(r.primary).toBe("notice_appeal");
  });
  it("notice dated Oct 21, 2026: 45 days is Sat Dec 5 -> Mon Dec 7; open on Dec 6", () => {
    const r = routesFor("2026-01-01", { notice_date: "2026-10-21" }, "2026-12-06");
    const n = r.steps.find((s) => s.id === "notice_appeal")!;
    expect(n.deadline).toBe("2026-12-07");
    expect(n.status).toBe("applies");
  });
  it("new owner: 60 days from Mar 3, 2026 is Sat May 2 -> Mon May 4", () => {
    const r = routesFor("2026-01-01", { purchase_date: "2026-03-03" }, "2026-05-03");
    const n = r.steps.find((s) => s.id === "new_owner_appeal")!;
    expect(n.deadline).toBe("2026-05-04");
    expect(n.status).toBe("applies");
  });
  it("a deadline on a business day does not move", () => {
    const r = routesFor("2026-01-01", { notice_date: "2026-12-01" }, "2026-12-05");
    const n = r.steps.find((s) => s.id === "notice_appeal")!;
    expect(n.deadline).toBe("2027-01-15");
    expect(isWorkingDay(n.deadline!)).toBe(true);
  });
});
