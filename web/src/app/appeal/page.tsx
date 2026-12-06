import type { Metadata } from "next";
import Link from "next/link";
import PageHead from "@/components/PageHead";
import DeadlineCalc from "@/components/DeadlineCalc";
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
        <div className="routes-grid">
          {ROUTES.map((r) => (
            <article key={r.id} id={r.id} style={{ ["--tone" as string]: r.tone }}>
              <h3>{r.name}</h3>
              <p className="rt-when ink">{r.when}</p>
              <blockquote>
                <p>&ldquo;{r.quote}&rdquo;</p>
              </blockquote>
              <dl>
                <dt className="ink">Who</dt>
                <dd>{r.who}</dd>
                <dt className="ink">How</dt>
                <dd>{r.how}</dd>
              </dl>
              <a href={r.link.href} target="_blank" rel="noreferrer">
                {r.link.label}
              </a>
            </article>
          ))}
        </div>
        <p className="fine">
          Missed a notice? SDAT: &ldquo;{Q.missed}&rdquo; Source: <a href={APPEAL_URL}>SDAT Assessment Appeal Process</a>.
        </p>
      </section>

      <section className="wrap sec split" aria-labelledby="cycle-h">
        <div>
          <h2 id="cycle-h" className="section-title">
            Which year is your home&rsquo;s?
          </h2>
          <p className="ch-lede">
            SDAT values each Prince George&rsquo;s County home every three years, in three areas. Your reassessment year decides whether you get a notice or file a
            petition.
          </p>
          <p className="fine">
            {Q.areas.map((a) => (
              <span key={a} style={{ display: "block" }}>
                &ldquo;{a}&rdquo;
              </span>
            ))}
            Source: <a href={AREAS_URL}>SDAT reassessment areas</a>. A result page reads the area from SDAT&rsquo;s data for you.
          </p>
        </div>
        <figure className="cycle" aria-label="Reassessment years by area">
          <div className="cycle-row head" aria-hidden="true">
            <span />
            {YEARS.map((yr) => (
              <span key={yr} className={`ink${yr === prYear ? " now" : ""}`}>
                {yr}
              </span>
            ))}
          </div>
          {AREAS.map((a) => (
            <div key={a.n} className="cycle-row">
              <span className="ink">Area {a.n}</span>
              {YEARS.map((yr) => (
                <span key={yr} className={a.years.includes(yr) ? (yr === prYear ? "dot now" : "dot") : "gap"} title={a.years.includes(yr) ? `Area ${a.n}: reassessed January 1, ${yr}` : undefined}>
                  {a.years.includes(yr) && <span className="visually-hidden">Area {a.n} reassessed January 1, {yr}</span>}
                </span>
              ))}
            </div>
          ))}
          <figcaption className="ink">Filled: reassessed for January 1 of that year. Warm: the coming January.</figcaption>
        </figure>
      </section>

      <section className="wrap sec" aria-labelledby="bring-h">
        <div className="sec-head">
          <h2 id="bring-h" className="section-title">
            What to bring
          </h2>
          <p className="ch-lede">An appeal argues about one number: the state&rsquo;s value at its valuation date. Evidence about that date carries the most weight.</p>
        </div>
        <ol className="bring">
          <li>
            <b>Your notice</b>
            <span>It carries the control number the online appeal asks for.</span>
          </li>
          <li>
            <b>Sales of similar homes, moved to the valuation date</b>
            <span>
              A Second Look brief lists up to five, with the index factor used. Ask the office for its Area Sales Listing too; SDAT provides one at no cost before
              a hearing.
            </span>
          </li>
          <li>
            <b>Evidence for any wrong fact</b>
            <span>A measurement, an appraisal or plans for living area; photos for condition. Check SDAT&rsquo;s record first with the property record card.</span>
          </li>
          <li>
            <b>Your account number</b>
            <span>
              District and account, from{" "}
              <a href={SDAT_SEARCH_URL} target="_blank" rel="noreferrer">
                SDAT&rsquo;s Real Property search
              </a>{" "}
              or any Second Look result page.
            </span>
          </li>
        </ol>
      </section>

      <section className="wrap sec office-card" aria-labelledby="office-h">
        <div>
          <h2 id="office-h" className="section-title">
            The assessment office
          </h2>
          <p className="ch-lede">{OFFICE.name}</p>
        </div>
        <dl className="office-dl">
          <div>
            <dt className="ink">Address</dt>
            <dd>{OFFICE.address}</dd>
          </div>
          <div>
            <dt className="ink">Phone</dt>
            <dd>
              <a href="tel:+13019522500">{OFFICE.phone}</a>
            </dd>
          </div>
          <div>
            <dt className="ink">Hours</dt>
            <dd>{OFFICE.hours}</dd>
          </div>
        </dl>
      </section>
    </>
  );
}
