"use client";
// The two date-driven deadlines, computed with the same code the result page uses: 45 days from a
// reassessment notice, 60 days from a transfer between January 1 and July 1. Both roll forward off a
// weekend or Maryland/federal holiday under Tax-Property §1-303.
import { useState } from "react";
import { CalendarClockIcon } from "lucide-react";
import { addDays, daysBetween, rollToBusinessDay, todayET, TP_1_303_URL } from "@/lib/routes";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NumberTicker } from "@/components/ui/number-ticker";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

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
    <Card className="calc-card w-full gap-0 py-0 shadow-2xl">
      <CardHeader className="border-b border-border px-5 py-4">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <CalendarClockIcon aria-hidden="true" className="size-4 text-primary" />
          Deadline calculator
        </CardTitle>
        <CardDescription className="text-xs">Same rules the result page uses, rolled past weekends and holidays.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 px-5 py-4">
        <ToggleGroup
          aria-label="Which date do you have?"
          value={[kind]}
          onValueChange={(v) => v[0] && setKind(v[0] as "notice" | "transfer")}
          className="w-full"
        >
          <ToggleGroupItem value="notice" className="flex-1">
            Date on my notice
          </ToggleGroupItem>
          <ToggleGroupItem value="transfer" className="flex-1">
            Date I bought
          </ToggleGroupItem>
        </ToggleGroup>
        <label className="text-xs font-medium text-fg-2" htmlFor="calc-date">
          {kind === "notice" ? "The date printed on your reassessment notice" : "The date your deed was recorded (the transfer date)"}
        </label>
        <input
          id="calc-date"
          className="h-10 w-full rounded-lg border border-input bg-background px-3 font-[inherit] text-sm text-foreground tabular outline-none transition-colors duration-(--dur-2) [color-scheme:dark] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          type="date"
          value={date}
          max={today}
          onChange={(e) => setDate(e.target.value)}
        />
      </CardContent>
      <Separator />
      <div className="flex min-h-32 flex-col justify-center gap-2 bg-muted/40 px-5 py-4" aria-live="polite">
        {!due && <p className="m-0 text-sm text-muted-foreground">Enter a date to see the deadline.</p>}
        {due && outside && (
          <p className="m-0 text-sm text-[var(--look)]">
            The new-owner appeal covers transfers after January 1 and before July 1. For this date, the Petition for Review (below) is the usual route.
          </p>
        )}
        {due && !outside && (
          <>
            <span className="text-xs font-medium text-muted-foreground">{kind === "notice" ? "Notice appeal due" : "New-owner appeal due"}</span>
            <b className="text-lg leading-tight font-semibold text-foreground">{long(due)}</b>
            {left != null && (
              <div className="flex items-baseline gap-2">
                {left > 0 && (
                  <NumberTicker
                    value={left}
                    format={(n) => Math.round(n).toLocaleString("en-US")}
                    className={cn("text-4xl leading-none font-semibold tracking-tight", left <= 14 ? "text-[var(--look)]" : "text-primary")}
                  />
                )}
                <Badge variant={left < 0 ? "destructive" : "outline"} className={cn(left >= 0 && left <= 14 && "border-[var(--look)] text-[var(--look)]")}>
                  {left < 0 ? `passed ${-left} days ago` : left === 0 ? "due today" : `${left} days left`}
                </Badge>
              </div>
            )}
            {raw !== due && (
              <p className="m-0 text-xs leading-relaxed text-fg-2">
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
    </Card>
  );
}
