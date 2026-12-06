import type { Metadata } from "next";
import Link from "next/link";
import CountyMark from "@/components/CountyMark";
import PageHead from "@/components/PageHead";
import AddressSearch from "@/components/AddressSearch";
import { FileTextIcon, FlaskConicalIcon, RouteIcon, ScaleIcon, UserIcon, XIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Kbd } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableRow } from "@/components/ui/table";

const PART_ICONS = [ScaleIcon, RouteIcon, FlaskConicalIcon, FileTextIcon];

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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PARTS.map(([t, d], i) => {
            const Icon = PART_ICONS[i];
            return (
              <Card key={t} className="gap-3 px-5 py-5 transition-shadow duration-(--dur-2) hover:ring-input">
                <div className="flex items-center justify-between">
                  <span className="grid size-9 place-items-center rounded-lg bg-primary/12 text-primary">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="text-xs font-medium text-muted-foreground tabular">{String(i + 1).padStart(2, "0")}</span>
                </div>
                <h3 className="m-0 text-base font-semibold text-foreground">{t}</h3>
                <p className="m-0 text-sm leading-relaxed text-fg-2">{d}</p>
              </Card>
            );
          })}
        </div>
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
        <div className="grid gap-4 md:grid-cols-2">
          {PEOPLE.map((p) => (
            <Card key={p.who} className="relative gap-4 px-5 py-5" style={{ ["--tone" as string]: p.tone }}>
              <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-(--tone)" />
              <h3 className="m-0 flex items-center gap-2 text-base font-semibold text-foreground">
                <UserIcon aria-hidden="true" className="size-4 text-(--tone)" />
                {p.who}
              </h3>
              <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt>
                  <Badge variant="outline">Has</Badge>
                </dt>
                <dd className="m-0 text-fg-2">{p.has}</dd>
                <dt>
                  <Badge variant="outline" className="border-(--tone) text-(--tone)">
                    Gets
                  </Badge>
                </dt>
                <dd className="m-0 text-fg-2">{p.gets}</dd>
              </dl>
            </Card>
          ))}
        </div>
        <p className="fine">
          Renters don&rsquo;t receive assessment notices; the owner of the building does. If you rent, the{" "}
          <Link href="/county">county page</Link> still shows how values compare across ZIP codes.
        </p>
      </section>

      <section className="wrap sec" aria-labelledby="not-h">
        <div className="grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
          <div>
            <h2 id="not-h" className="section-title">
              What it isn&rsquo;t
            </h2>
            <p className="ch-lede">The limits are part of the product. They are also on every result page.</p>
          </div>
          <Card className="gap-0 py-2">
            <ul className="m-0 list-none p-0">
              {NOT.map((n, i) => (
                <li key={n}>
                  {i > 0 && <Separator />}
                  <div className="flex items-start gap-3 px-5 py-3 text-sm text-fg-2">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[var(--high)]/12 text-[var(--high)]">
                      <XIcon aria-hidden="true" className="size-3" strokeWidth={2.5} />
                    </span>
                    {n}
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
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
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Card className="gap-4 px-5 py-5">
            <h3 className="m-0 text-sm font-semibold text-foreground">Add it in four steps</h3>
            <ol className="m-0 flex list-none flex-col gap-3 p-0 text-sm text-fg-2">
              {[
                <>In ChatGPT on the web, open Plugins and choose <Kbd>+</Kbd>.</>,
                <>Choose Add custom MCP server and name it Second Look.</>,
                <>
                  Enter the server address <code className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-foreground">https://second-look-chatgpt.vercel.app/mcp</code> and choose No
                  authentication.
                </>,
                <>Review the disclosure, install, then mention @Second Look in a new chat and ask about a Prince George&rsquo;s County address.</>,
              ].map((t, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-semibold text-primary tabular">
                    {i + 1}
                  </span>
                  <span className="pt-0.5">{t}</span>
                </li>
              ))}
            </ol>
          </Card>
          <Card className="gap-0 py-0">
            <Table>
              <TableCaption className="mt-0 caption-top border-b border-border px-5 py-3 text-left text-xs font-medium">The app&rsquo;s three tools</TableCaption>
              <TableBody>
                {[
                  ["find_home", "Finds the SDAT account for an address, or asks which one you mean."],
                  ["check_home", "Returns the evidence this site shows: estimate, range, sales, route and date."],
                  ["test_living_area", "Runs only from the card, after you confirm a measured area yourself. Nothing is stored."],
                ].map(([k, d]) => (
                  <TableRow key={k}>
                    <TableHead scope="row" className="h-auto px-5 py-3 align-top">
                      <code className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-foreground">{k}</code>
                    </TableHead>
                    <TableCell className="pr-5 align-top whitespace-normal text-fg-2">{d}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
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
