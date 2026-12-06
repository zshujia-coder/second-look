import type { Metadata } from "next";
import Link from "next/link";
import PageHead from "@/components/PageHead";
import DeadlineCalc from "@/components/DeadlineCalc";
import { ArrowUpRightIcon, ClockIcon, MapPinIcon, PhoneIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { APPEAL_URL, AREAS_URL, ONLINE_APPEAL_URL, OFFICE, PETITION_FORM_URL, Q, RIGHTS_URL, SDAT_SEARCH_URL, firstWorkingDayAfterJan1, todayET } from "@/lib/routes";

export const metadata: Metadata = {
  title: "How to appeal a Prince George's County assessment: Second Look",
  description: "The four official routes to challenge the state's value of a Prince George's County home, their deadlines in SDAT's own words, and a deadline calculator.",
};

// the Petition date and the coming area move with the calendar
export const revalidate = 3600;

const long = (s: string) => new Date(s + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

// every third January 1, from the years SDAT publishes for each area
const AREAS = [
  { n: 1, years: [2025, 2028] },
  { n: 2, years: [2023, 2026] },
  { n: 3, years: [2024, 2027] },
];
const YEARS = [2023, 2024, 2025, 2026, 2027, 2028];

const BRING: { t: string; d: React.ReactNode }[] = [
  { t: "Your notice", d: "It carries the control number the online appeal asks for." },
  {
    t: "Sales of similar homes, moved to the valuation date",
    d: "A Second Look brief lists up to five, with the index factor used. Ask the office for its Area Sales Listing too; SDAT provides one at no cost before a hearing.",
  },
  {
    t: "Evidence for any wrong fact",
    d: <>A measurement, an appraisal or plans for living area; photos for condition. Check SDAT&rsquo;s record first with the property record card.</>,
  },
  {
    t: "Your account number",
    d: (
      <>
        District and account, from{" "}
        <a href={SDAT_SEARCH_URL} target="_blank" rel="noreferrer">
          SDAT&rsquo;s Real Property search
        </a>{" "}
        or any Second Look result page.
      </>
    ),
  },
];

export default function Appeal() {
  const today = todayET();
  const y = Number(today.slice(0, 4));
  const prYear = firstWorkingDayAfterJan1(y) >= today ? y : y + 1;
  const pr = firstWorkingDayAfterJan1(prYear);
  const reassessedNext = AREAS.find((a) => a.years.includes(prYear))?.n;

  const ROUTES = [
    {
      id: "notice",
      name: "Appeal your reassessment notice",
      when: "Within 45 days of the notice date",
      quote: Q.notice,
      who: `Homes reassessed this cycle. ${reassessedNext ? `For January 1, ${prYear}, that is Area ${reassessedNext}.` : ""}`,
      how: "File online with the control number on your notice, or mail the appeal form that came with it.",
      link: { href: ONLINE_APPEAL_URL, label: "SDAT online appeal" },
      tone: "var(--home)",
    },
    {
      id: "petition",
      name: "File a Petition for Review",
      when: `By ${long(pr)}`,
      quote: Q.petition,
      who: `Homes in the two areas not reassessed for January 1, ${prYear}.`,
      how: "Fill in SDAT form 0726-A and mail it to the assessment office. You can ask for a written review instead of a hearing.",
      link: { href: PETITION_FORM_URL, label: "Form 0726-A (PDF)" },
      tone: "var(--act)",
    },
    {
      id: "owner",
      name: "Appeal as a new owner",
      when: "Within 60 days of the transfer",
      quote: Q.purchase,
      who: "Buyers whose deed was recorded after January 1 and before July 1.",
      how: "Use the same form 0726-A, which covers new-owner appeals.",
      link: { href: PETITION_FORM_URL, label: "Form 0726-A (PDF)" },
      tone: "var(--look)",
    },
    {
      id: "error",
      name: "Ask the assessor to correct a record error",
      when: "Any time",
      quote: Q.error,
      who: "Anyone whose record has a fact wrong: living area, bathrooms, a finished basement that isn't.",
      how: "Write to or call the assessment office with your evidence and account number. If you are also appealing, put the same evidence in the appeal.",
      link: { href: RIGHTS_URL, label: "Property Owner's Bill of Rights" },
      tone: "var(--fg-2)",
    },
  ];

  return (
    <>
      <PageHead
        id="ap-h"
        title="How to appeal an assessment in Prince George's County"
        lede={
          <>
            Four official routes, each with its own clock. The rules below are quoted word for word from the Maryland State Department of Assessments and
            Taxation (SDAT). To see which one applies to a specific home, <Link href="/">search its address</Link>.
          </>
        }
        aside={<DeadlineCalc />}
        figs={[
          { v: "45 days", l: "from the notice date", tone: "var(--home)" },
          { v: long(pr), l: "next Petition for Review deadline", tone: "var(--act)" },
          { v: "60 days", l: "after a transfer, Jan 1 to Jul 1", tone: "var(--look)" },
          { v: "4", l: "official routes, quoted from SDAT" },
        ]}
      />

      <section className="wrap sec" aria-labelledby="routes-h">
        <div className="sec-head">
          <h2 id="routes-h" className="section-title">
            The four routes
          </h2>
          <p className="ch-lede">Most homes have exactly one date-bound route open at a time. The record-error request is always open.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {ROUTES.map((r, i) => (
            <Card key={r.id} id={r.id} className="relative scroll-mt-24 gap-4 pt-5 transition-shadow duration-(--dur-2) hover:ring-input" style={{ ["--tone" as string]: r.tone }}>
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-(--tone)" />
              <CardHeader className="px-5">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="tabular text-fg-3">
                    {String(i + 1).padStart(2, "0")}
                  </Badge>
                  <Badge variant="outline" className="border-(--tone) text-(--tone)">
                    <ClockIcon aria-hidden="true" />
                    {r.when}
                  </Badge>
                </div>
                <CardTitle className="mt-2 text-lg font-semibold">
                  <h3 className="m-0 text-inherit">{r.name}</h3>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4 px-5">
                <blockquote className="m-0 rounded-lg border-l-2 border-(--tone) bg-muted/60 px-4 py-3 text-sm leading-relaxed text-fg-2">
                  <p className="m-0">&ldquo;{r.quote}&rdquo;</p>
                </blockquote>
                <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                  <dt className="font-medium text-muted-foreground">Who</dt>
                  <dd className="m-0 text-fg-2">{r.who}</dd>
                  <dt className="font-medium text-muted-foreground">How</dt>
                  <dd className="m-0 text-fg-2">{r.how}</dd>
                </dl>
              </CardContent>
              <CardFooter className="mt-auto border-border bg-transparent px-5 py-4">
                <a href={r.link.href} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "no-underline")}>
                  {r.link.label}
                  <ArrowUpRightIcon aria-hidden="true" />
                </a>
              </CardFooter>
            </Card>
          ))}
        </div>
        <p className="fine">
          Missed a notice? SDAT: &ldquo;{Q.missed}&rdquo; Source: <a href={APPEAL_URL}>SDAT Assessment Appeal Process</a>.
        </p>
      </section>

      <section className="wrap sec" aria-labelledby="cycle-h">
        <div className="grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
          <div>
            <h2 id="cycle-h" className="section-title">
              Which year is your home&rsquo;s?
            </h2>
            <p className="ch-lede">
              SDAT values each Prince George&rsquo;s County home every three years, in three areas. Your reassessment year decides whether you get a notice or file a
              petition.
            </p>
            <div className="fine flex flex-col gap-1">
              {Q.areas.map((a) => (
                <span key={a}>&ldquo;{a}&rdquo;</span>
              ))}
              <span>
                Source: <a href={AREAS_URL}>SDAT reassessment areas</a>. A result page reads the area from SDAT&rsquo;s data for you.
              </span>
            </div>
          </div>
          <Card className="gap-0 py-0">
            <figure className="m-0" aria-label="Reassessment years by area">
              <Table wrapperClassName="px-2 pt-2" className="[&_td]:px-1 [&_th]:px-1 sm:[&_td]:px-3 sm:[&_th]:px-3">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead scope="col">
                      <span className="visually-hidden">Area</span>
                    </TableHead>
                    {YEARS.map((yr) => (
                      <TableHead key={yr} scope="col" className={cn("text-center tabular", yr === prYear && "text-[var(--home)]")}>
                        {yr}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {AREAS.map((a) => (
                    <TableRow key={a.n} className={cn(a.n === reassessedNext && "bg-muted/40")}>
                      <TableHead scope="row" className="font-medium whitespace-nowrap text-foreground">
                        Area {a.n}
                        {a.n === reassessedNext && (
                          <Badge variant="outline" className="ml-2 border-[var(--home)] text-[var(--home)] max-sm:hidden">
                            next
                          </Badge>
                        )}
                      </TableHead>
                      {YEARS.map((yr) => {
                        const on = a.years.includes(yr);
                        return (
                          <TableCell key={yr} className="text-center" title={on ? `Area ${a.n}: reassessed January 1, ${yr}` : undefined}>
                            {on ? (
                              <span
                                className={cn(
                                  "inline-block size-3 rounded-full",
                                  yr === prYear ? "bg-[var(--home)] shadow-[0_0_0_4px_color-mix(in_oklab,var(--home)_25%,transparent)]" : "bg-foreground/80",
                                )}
                              >
                                <span className="visually-hidden">Area {a.n} reassessed January 1, {yr}</span>
                              </span>
                            ) : (
                              <span aria-hidden="true" className="inline-block size-1 rounded-full bg-border" />
                            )}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <figcaption className="border-t border-border px-5 py-3 text-xs text-muted-foreground">Filled: reassessed for January 1 of that year. Warm: the coming January.</figcaption>
            </figure>
          </Card>
        </div>
      </section>

      <section className="wrap sec" aria-labelledby="bring-h">
        <div className="sec-head">
          <h2 id="bring-h" className="section-title">
            What to bring
          </h2>
          <p className="ch-lede">An appeal argues about one number: the state&rsquo;s value at its valuation date. Evidence about that date carries the most weight.</p>
        </div>
        <ol className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2">
          {BRING.map((b, i) => (
            <li key={i}>
              <Card className="h-full flex-row items-start gap-4 px-5 py-5">
                <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-semibold text-primary tabular">
                  {i + 1}
                </span>
                <div className="flex flex-col gap-1">
                  <b className="text-sm font-semibold text-foreground">{b.t}</b>
                  <span className="text-sm leading-relaxed text-fg-2">{b.d}</span>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap sec" aria-labelledby="office-h">
        <Card className="gap-6 px-6 py-6">
          <div>
            <h2 id="office-h" className="section-title">
              The assessment office
            </h2>
            <p className="ch-lede m-0">{OFFICE.name}</p>
          </div>
          <dl className="m-0 grid gap-4 sm:grid-cols-3">
            {[
              { k: "Address", v: OFFICE.address, I: MapPinIcon },
              { k: "Phone", v: <a href="tel:+13019522500">{OFFICE.phone}</a>, I: PhoneIcon },
              { k: "Hours", v: OFFICE.hours, I: ClockIcon },
            ].map(({ k, v, I }) => (
              <div key={k} className="flex flex-col gap-1 rounded-lg bg-muted/60 px-4 py-3">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <I aria-hidden="true" className="size-3.5" />
                  {k}
                </dt>
                <dd className="m-0 text-sm text-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </section>
    </>
  );
}
