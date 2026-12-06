import type { Metadata } from "next";
import Link from "next/link";
import CountyMark from "@/components/CountyMark";
import PageHead from "@/components/PageHead";
import AddressSearch from "@/components/AddressSearch";

export const metadata: Metadata = {
  title: "About Second Look: what it is and who it's for",
  description: "A free second opinion on the state's value of a Prince George's County home, with the official appeal route and its date.",
};

const PEOPLE = [
  {
    who: "A first-time buyer in Bowie",
    has: "A reassessment notice, one number on it, and 45 days.",
    gets: "Whether that number sits above an independent estimate and five real sales, and the date the appeal is due.",
    tone: "var(--high)",
  },
  {
    who: "A homeowner in College Park",
    has: "A house near the University of Maryland, in older streets where sizes and ages vary from lot to lot.",
    gets: "Nearby sales picked by distance, size, age and use without looking at price, each moved to the date the state valued the home.",
    tone: "var(--act)",
  },
  {
    who: "A longtime owner in Fort Washington",
    has: "A value that jumped, a record that may have the living area wrong, and no appraisal on hand.",
    gets: "A test: enter a measured area and see how the estimate moves, plus how to ask SDAT to fix the record.",
    tone: "var(--look)",
  },
  {
    who: "A housing counselor or legal-aid volunteer",
    has: "Several families, several notices, very little time per case.",
    gets: "The same four-part answer for every home, and a one-page brief each family can bring to the assessment office.",
    tone: "var(--home)",
  },
];

const PARTS = [
  ["Checks", "The state's value against an independent estimate, its 80% range and up to five real nearby sales, all at the date the state valued the home."],
  ["Routes", "The official way to challenge it (notice appeal, Petition for Review, new-owner appeal or a record correction), quoted from SDAT, with its date."],
  ["Tests", "One fact the record may have wrong, living area, re-run through the actual model. The state's value never changes in a test."],
  ["Prints", "A brief with the deadline at the top, the sales you kept and the route, to hand to the assessment office."],
] as const;

const NOT = [
  "Not an appraisal, and not legal or tax advice.",
  "Not affiliated with the State of Maryland or Prince George's County.",
  "Stores nothing you type: no accounts, no saved searches.",
  "Never lists other people's homes as \"over-assessed\" or shows anyone's Homestead status.",
];

export default function About() {
  return (
    <>
      <PageHead
        id="about-h"
        title={<>A second opinion on the number that sets your property tax</>}
        lede={
          <>
            Every Prince George&rsquo;s County home has a value set by the Maryland State Department of Assessments and Taxation (SDAT). It drives the tax bill
            every year, and the window to challenge it is short. Second Look gives homeowners the evidence and the official next step in one search, free.
          </>
        }
        aside={<CountyMark title="Prince George's County, traced from its homes, with its towns" />}
        figs={[
          { v: "209,608", l: "owner-occupied homes in the county" },
          { v: "1 in 3", l: "2026 sales where the state's value was above the price", tone: "var(--high)" },
          { v: "45 days", l: "to appeal a reassessment notice", tone: "var(--home)" },
          { v: "$0", l: "to use, and nothing stored" },
        ]}
      />

      <section className="wrap sec" aria-labelledby="what-h">
        <div className="sec-head">
          <h2 id="what-h" className="section-title">
            What it does, in four parts
          </h2>
          <p className="ch-lede">The same order on every result page, from the number on the notice to a printout for the office.</p>
        </div>
        <ol className="quad">
          {PARTS.map(([t, d], i) => (
            <li key={t}>
              <span className="quad-n ink">{String(i + 1).padStart(2, "0")}</span>
              <b>{t}</b>
              <span>{d}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap sec" aria-labelledby="who-h">
        <div className="sec-head">
          <h2 id="who-h" className="section-title">
            Who it&rsquo;s for
          </h2>
          <p className="ch-lede">
            Homeowners in Prince George&rsquo;s County, College Park and the University of Maryland&rsquo;s neighbours included, and the people who help them. A
            phone is enough.
          </p>
        </div>
        <div className="people">
          {PEOPLE.map((p) => (
            <article key={p.who} style={{ ["--tone" as string]: p.tone }}>
              <h3>{p.who}</h3>
              <dl>
                <dt className="ink">Has</dt>
                <dd>{p.has}</dd>
                <dt className="ink">Gets</dt>
                <dd>{p.gets}</dd>
              </dl>
            </article>
          ))}
        </div>
        <p className="fine">
          Renters don&rsquo;t receive assessment notices; the owner of the building does. If you rent, the{" "}
          <Link href="/county">county page</Link> still shows how values compare across ZIP codes.
        </p>
      </section>

      <section className="wrap sec split" aria-labelledby="not-h">
        <div>
          <h2 id="not-h" className="section-title">
            What it isn&rsquo;t
          </h2>
          <p className="ch-lede">The limits are part of the product. They are also on every result page.</p>
        </div>
        <ul className="nots">
          {NOT.map((n) => (
            <li key={n}>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
              {n}
            </li>
          ))}
        </ul>
      </section>

      <section className="wrap sec" id="chatgpt" aria-labelledby="gpt-h">
        <div className="sec-head">
          <h2 id="gpt-h" className="section-title">
            Use it inside ChatGPT
          </h2>
          <p className="ch-lede">
            Second Look also runs as a ChatGPT app: a read-only MCP server that calls this site&rsquo;s API and shows the same card, plus an evidence explorer with
            the gap equation, the model&rsquo;s ranges and the sales as heights.
          </p>
        </div>
        <div className="gpt-grid">
          <ol className="steps">
            <li>
              <span>In ChatGPT on the web, open Plugins and choose +.</span>
            </li>
            <li>
              <span>Choose Add custom MCP server and name it Second Look.</span>
            </li>
            <li>
              <span>
                Enter the server address <code className="ink">https://second-look-chatgpt.vercel.app/mcp</code> and choose No authentication.
              </span>
            </li>
            <li>
              <span>Review the disclosure, install, then mention @Second Look in a new chat and ask about a Prince George&rsquo;s County address.</span>
            </li>
          </ol>
          <table className="tools">
            <caption className="ink">The app&rsquo;s three tools</caption>
            <tbody>
              <tr>
                <th scope="row">
                  <code className="ink">find_home</code>
                </th>
                <td>Finds the SDAT account for an address, or asks which one you mean.</td>
              </tr>
              <tr>
                <th scope="row">
                  <code className="ink">check_home</code>
                </th>
                <td>Returns the evidence this site shows: estimate, range, sales, route and date.</td>
              </tr>
              <tr>
                <th scope="row">
                  <code className="ink">test_living_area</code>
                </th>
                <td>Runs only from the card, after you confirm a measured area yourself. Nothing is stored.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="wrap sec cta" aria-labelledby="try-h">
        <h2 id="try-h" className="section-title">
          Try it on your own address
        </h2>
        <AddressSearch />
        <p className="fine">
          Or read the <Link href="/appeal">appeal guide</Link>, the <Link href="/county">county by ZIP</Link>, or <Link href="/method">how the estimate was tested</Link>.
        </p>
      </section>
    </>
  );
}
