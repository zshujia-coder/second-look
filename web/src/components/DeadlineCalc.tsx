"use client";
// The two date-driven deadlines, computed with the same code the result page uses: 45 days from a
// reassessment notice, 60 days from a transfer between January 1 and July 1. Both roll forward off a
// weekend or Maryland/federal holiday under Tax-Property §1-303.
import { useState } from "react";
import { addDays, daysBetween, rollToBusinessDay, todayET, TP_1_303_URL } from "@/lib/routes";

const long = (s: string) => new Date(s + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export default function DeadlineCalc() {
  const [kind, setKind] = useState<"notice" | "transfer">("notice");
  const [date, setDate] = useState("");
  const [today] = useState(() => todayET());
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(date) && Number(date.slice(0, 4)) >= 2000;
  const m = ok ? Number(date.slice(5, 7)) : 0;
  const outside = kind === "transfer" && ok && !(m >= 1 && m <= 6 && date.slice(5) !== "01-01");
  const raw = ok ? addDays(date, kind === "notice" ? 45 : 60) : null;
  const due = raw ? rollToBusinessDay(raw) : null;
  const left = due ? daysBetween(today, due) : null;
  return (
    <div className="calc">
      <div className="calc-in">
        <div className="seg" role="radiogroup" aria-label="Which date do you have?">
          <button type="button" role="radio" aria-checked={kind === "notice"} onClick={() => setKind("notice")}>
            Date on my notice
          </button>
          <button type="button" role="radio" aria-checked={kind === "transfer"} onClick={() => setKind("transfer")}>
            Date I bought (transfer)
          </button>
        </div>
        <label className="label" htmlFor="calc-date">
          {kind === "notice" ? "The date printed on your reassessment notice" : "The date your deed was recorded (the transfer date)"}
        </label>
        <input id="calc-date" className="input" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
      </div>
      <div className="calc-out" aria-live="polite">
        {!due && <p className="calc-empty">Enter a date to see the deadline.</p>}
        {due && outside && (
          <p className="conflict">
            The new-owner appeal covers transfers after January 1 and before July 1. For this date, the Petition for Review (below) is the usual route.
          </p>
        )}
        {due && !outside && (
          <>
            <span className="ink calc-k">{kind === "notice" ? "Notice appeal due" : "New-owner appeal due"}</span>
            <b className="calc-date">{long(due)}</b>
            <span className={left != null && left < 0 ? "pill gone" : left != null && left <= 14 ? "pill soon" : "pill"}>
              {left == null ? "" : left < 0 ? `passed ${-left} days ago` : left === 0 ? "due today" : `${left} days left`}
            </span>
            {raw !== due && (
              <p className="def">
                Day {kind === "notice" ? 45 : 60} is {long(raw as string)}, not a business day. Under{" "}
                <a href={TP_1_303_URL} target="_blank" rel="noreferrer">
                  Tax-Property §1-303
                </a>{" "}
                a filing on the next business day is timely. Filing earlier is safer.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
