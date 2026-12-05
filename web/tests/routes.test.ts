import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { Q, firstWorkingDayAfterJan1, routesFor, isWorkingDay } from "@/lib/routes";

const page = (f: string) =>
  fs.readFileSync(path.resolve(__dirname, "../../verify/sdat_pages", f), "utf8").replace(/​/g, "").replace(/\s+/g, " ");

describe("quotes are word for word from SDAT's pages", () => {
  it("appeal page", () => {
    const t = page("assessment-appeal-process.txt");
    for (const q of [Q.notice, Q.petition, Q.missed, Q.purchase]) expect(t).toContain(q);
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
  it("notice date gives a 45-day deadline and flags a weekend", () => {
    const r = routesFor("2024-01-01", { notice_date: "2026-12-30" }, "2027-01-02");
    const n = r.steps[0];
    expect(n.deadline).toBe("2027-02-13");
    expect(n.status).toBe("applies");
    expect(n.caution).toMatch(/Saturday/);
  });
  it("expired notice window points to next year's petition", () => {
    const r = routesFor("2024-01-01", { notice_date: "2025-12-30" }, "2026-12-05");
    expect(r.steps[0].status).toBe("closed");
  });
  it("after Jan 4 the petition deadline rolls to the next year", () => {
    const r = routesFor("2025-01-01", {}, "2027-01-05");
    expect(r.steps.find((s) => s.id === "petition_for_review")!.deadline).toBe("2028-01-03");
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
