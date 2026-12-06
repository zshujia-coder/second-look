import type { Metadata } from "next";
import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { meta } from "@/lib/server/store";
import PageHead from "@/components/PageHead";
import CountyMark from "@/components/CountyMark";
import ZipGrid from "./ZipGrid";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const metadata: Metadata = { title: "Prince George's County by ZIP: Second Look" };

type Z = { zip: string; city: string; n_residential: number; median_assessment: number | null; median_ratio: number | null; pct_flag2: number | null; homestead_gap_share: number | null; n_owner_occupied: number };
type Geo = { features: { properties: { zip: string }; geometry: { type: string; coordinates: number[][][] | number[][][][] } }[] };

function readPublic<T>(f: string): T {
  return JSON.parse(fs.readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "data", f), "utf8")) as T;
}

// sequential ramps on the night ground, each one hue ordered dim to bright: ember for "looks high",
// periwinkle for Homestead (brighter = more)
const RAMP_HIGH = ["#22142a", "#47202e", "#7a2f2c", "#b4432b", "#e8582f", "#ff7a4d"];
const RAMP_HS = ["#18181b", "#1d2a44", "#25407a", "#3561b0", "#4f86e0", "#6ea8ff"];
// ZIPs whose shares rest on too few homes, or whose "homes" are mostly land (very low median value)
const THIN_N = 500;
const THIN_MEDIAN = 50000;
const isThin = (z: { n_residential: number; median_assessment: number | null }) => z.n_residential < THIN_N || (z.median_assessment ?? 0) < THIN_MEDIAN;
function binOf(v: number, cuts: number[]) {
  let i = 0;
  while (i < cuts.length && v > cuts[i]) i++;
  return i;
}

function ZipMap({ geo, value, thin, ramp, cuts, label, fmt, title, id }: { geo: Geo; value: Map<string, number | null>; thin: Set<string>; ramp: string[]; cuts: number[]; label: string; fmt: (v: number) => string; title: string; id: string }) {
  const all = geo.features.flatMap((f) => (f.geometry.type === "Polygon" ? [f.geometry.coordinates as number[][][]] : (f.geometry.coordinates as number[][][][])));
  // bounds over every vertex of every ring (polygon → rings → [lon, lat])
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const poly of all)
    for (const ring of poly)
      for (const [lon, lat] of ring) {
        if (lon < x0) x0 = lon;
        if (lon > x1) x1 = lon;
        if (lat < y0) y0 = lat;
        if (lat > y1) y1 = lat;
      }
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
  const W = 420;
  const H = Math.round((W * (y1 - y0)) / ((x1 - x0) * k));
  const px = (lon: number) => ((lon - x0) / (x1 - x0)) * (W - 8) + 4;
  const py = (lat: number) => H - 4 - ((lat - y0) / (y1 - y0)) * (H - 8);
  return (
    <figure className="zipmap m-0 flex flex-col gap-4" aria-labelledby={`zm-${id}`}>
      <h3 id={`zm-${id}`} className="m-0 text-base font-semibold text-foreground">
        {title}
      </h3>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}. Hatched ZIPs have too little data to compare. The table below lists every value.`}>
        <defs>
          <pattern id={`hatch-${id}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="var(--bg)" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--hair-2)" strokeWidth="2" />
          </pattern>
        </defs>
        {geo.features.map((f) => {
          const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates as number[][][]] : (f.geometry.coordinates as number[][][][]);
          const v = value.get(f.properties.zip);
          const d = polys.map((poly) => poly.map((ring) => "M" + ring.map(([lon, lat]) => `${px(lon).toFixed(1)},${py(lat).toFixed(1)}`).join("L") + "Z").join("")).join("");
          return (
            <path key={f.properties.zip} d={d} fill={v == null || thin.has(f.properties.zip) ? `url(#hatch-${id})` : ramp[binOf(v, cuts)]} stroke="var(--bg)" strokeWidth={1}>
              <title>{`${f.properties.zip}: ${v == null ? "not enough homes" : fmt(v) + (thin.has(f.properties.zip) ? " (too little data to compare)" : "")}`}</title>
            </path>
          );
        })}
      </svg>
      <figcaption>
        <span className="legend" aria-hidden="true">
          {ramp.map((c, i) => (
            <span key={c}>
              <i style={{ background: c, outline: "1px solid var(--hair-2)" }} />
              {i === 0 ? `≤ ${fmt(cuts[0])}` : i === ramp.length - 1 ? `> ${fmt(cuts[cuts.length - 1])}` : `${fmt(cuts[i - 1])} to ${fmt(cuts[i])}`}
            </span>
          ))}
          <span>
            <i style={{ background: `repeating-linear-gradient(45deg, var(--bg) 0 2px, var(--hair-2) 2px 4px)`, outline: "1px solid var(--hair-2)" }} />
            Too little data
          </span>
        </span>
        <span className="def" style={{ display: "block", marginTop: 6 }}>
          {label}
        </span>
      </figcaption>
    </figure>
  );
}

export default function County() {
  const zips = readPublic<Z[]>("zips.json").filter((z) => z.n_residential >= 50);
  const geo = readPublic<Geo>("zips.geojson");
  const m = meta() as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const hs = m.homestead;
  const p = (v: number | null) => (v == null ? "n/a" : `${(v * 100).toFixed(1)}%`);
  const thin = new Set(zips.filter(isThin).map((z) => z.zip));
  const flagMap = new Map(zips.map((z) => [z.zip, z.pct_flag2]));
  const hsMap = new Map(zips.map((z) => [z.zip, z.homestead_gap_share]));
  // thin-data ZIPs have unstable shares: rank them after the rest
  const sorted = [...zips].sort((a, b) => Number(isThin(a)) - Number(isThin(b)) || (b.pct_flag2 ?? 0) - (a.pct_flag2 ?? 0));
  return (
    <>
      <PageHead
        id="c-h"
        title="The county, ZIP by ZIP"
        lede={
          <>
            Two things that vary across Prince George&rsquo;s County: how often the state&rsquo;s value is above our estimate by enough to flag, and how many
            owner-occupied homes have no Homestead Tax Credit application on file. Both are totals for a ZIP code, never a single house. Pick a ZIP for its own
            page.
          </>
        }
        aside={<CountyMark title="Prince George's County with its towns" />}
        figs={[
          { v: "3.9%", l: "of modeled homes flagged \u201clooks high\u201d", tone: "var(--high)" },
          { v: p(hs.share), l: "owner-occupied homes with no Homestead application", tone: "var(--act)" },
          { v: String(zips.filter((z) => !isThin(z)).length), l: "ZIP codes with enough homes to compare" },
        ]}
      />
      <div className="wrap county">
      <article className="prose" style={{ maxWidth: "none" }}>
        <ZipGrid
          zips={sorted
            .filter((z) => !isThin(z))
            .map((z) => ({ zip: z.zip, place: z.city.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()), flag: z.pct_flag2, label: p(z.pct_flag2) }))}
        />
        <Card className="mt-8 gap-0 px-5 py-5">
          <Tabs defaultValue="flag">
            <TabsList aria-label="Which county map">
              <TabsTrigger value="flag">Flagged &ldquo;looks high&rdquo;</TabsTrigger>
              <TabsTrigger value="hs">No Homestead application</TabsTrigger>
            </TabsList>
            <TabsContent value="flag" keepMounted className="data-hidden:hidden">
              <ZipMap
                id="flag"
                geo={geo}
                value={flagMap}
                thin={thin}
                ramp={RAMP_HIGH}
                cuts={[0.01, 0.02, 0.04, 0.06, 0.1]}
                fmt={(v) => `${Math.round(v * 100)}%`}
                title="Share of modeled homes flagged “looks high”"
                label="Flag = state value more than 7.3% above Second Look's estimate. County-wide: 3.9%."
              />
            </TabsContent>
            <TabsContent value="hs" keepMounted className="data-hidden:hidden">
              <ZipMap
                id="hs"
                geo={geo}
                value={hsMap}
                thin={thin}
                ramp={RAMP_HS}
                cuts={[0.25, 0.32, 0.38, 0.44, 0.5]}
                fmt={(v) => `${Math.round(v * 100)}%`}
                title="Owner-occupied homes with no Homestead application on file"
                label={`County-wide: ${p(hs.share)} (${hs.no_application.toLocaleString()} of ${hs.owner_occupied.toLocaleString()}). Code meanings are inferred, not official.`}
              />
            </TabsContent>
          </Tabs>
        </Card>

        <h2>Check your own Homestead credit</h2>
        <p>
          The Homestead Tax Credit limits how fast the taxable value of your principal residence can rise (3% a year for the county portion in Prince
          George&rsquo;s). It needs a one-time application. Second Look does not show any home&rsquo;s status: a public list of homes without the credit would be a
          ready-made target list for paid &ldquo;we&rsquo;ll file it for you&rdquo; mailers, and applying is free. Check your own status on{" "}
          <a href="https://sdat.dat.maryland.gov/RealProperty/Pages/default.aspx">SDAT&rsquo;s Real Property search</a> or apply through{" "}
          <a href="https://dat.maryland.gov/realproperty/Pages/FAQ-Homestead-Tax-Credit.aspx">SDAT&rsquo;s Homestead Tax Credit page</a>.
        </p>
        <p className="def">
          How the Homestead figure was read: SDAT publishes the &ldquo;Homestead Qualification Code&rdquo; field without a list of what its values mean. We read a
          blank code as &ldquo;no application on file&rdquo; and code A as &ldquo;approved,&rdquo; from patterns in the data. That is an inference; if it is wrong,
          these shares are wrong. Owner-occupied means SDAT&rsquo;s principal-residence code on a residential parcel.
        </p>

        <h2>Every ZIP</h2>
        <p>
          Sorted by the share flagged &ldquo;looks high&rdquo;. ZIP codes that cross the county line (Waldorf, Silver Spring, Laurel and others) count only
          their Prince George&rsquo;s County homes. ZIPs with fewer than {THIN_N} such homes, or a median state value under $
          {THIN_MEDIAN.toLocaleString()} (mostly land, not houses), are marked &ldquo;thin&rdquo;, hatched on the maps and listed last: their shares swing on a
          handful of parcels.
        </p>
        <Card className="not-prose mt-4 gap-0 py-0">
          <Table
            wrapperProps={{ tabIndex: 0, role: "region", "aria-label": "Figures for every ZIP (scrolls sideways on narrow screens)" }}
            wrapperClassName="max-h-[640px] overflow-y-auto outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            className="min-w-[720px]"
          >
            <caption className="visually-hidden">Second Look figures by ZIP code, sorted by share flagged; small ZIPs last</caption>
            <TableHeader className="sticky top-0 z-[1] bg-card">
              <TableRow className="hover:bg-transparent">
                <TableHead scope="col" className="px-5">ZIP</TableHead>
                <TableHead scope="col">Place</TableHead>
                <TableHead scope="col" className="text-right">Residential parcels</TableHead>
                <TableHead scope="col" className="text-right">Median state value</TableHead>
                <TableHead scope="col" className="text-right">Flagged &ldquo;looks high&rdquo;</TableHead>
                <TableHead scope="col" className="px-5 text-right whitespace-normal">No Homestead application (owner-occupied)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((z) => (
                <TableRow key={z.zip} className={thin.has(z.zip) ? "text-muted-foreground" : undefined}>
                  <TableCell className="px-5 font-medium tabular">
                    <span className="inline-flex items-center gap-2">
                      {isThin(z) ? z.zip : <Link href={`/county/${z.zip}`}>{z.zip}</Link>}
                      {thin.has(z.zip) && <Badge variant="outline" className="text-muted-foreground">thin</Badge>}
                    </span>
                  </TableCell>
                  <TableCell className="text-fg-2">{z.city.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}</TableCell>
                  <TableCell className="text-right tabular">{z.n_residential.toLocaleString()}</TableCell>
                  <TableCell className="text-right tabular">{z.median_assessment ? "$" + Math.round(z.median_assessment).toLocaleString() : "n/a"}</TableCell>
                  <TableCell className="text-right tabular text-[var(--high)]">{p(z.pct_flag2)}</TableCell>
                  <TableCell className="px-5 text-right tabular">{p(z.homestead_gap_share)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
        <p className="def" style={{ marginTop: 12 }}>
          ZIP shapes: Census TIGER/Line ZCTAs (public domain), simplified. ZIPs with fewer than 50 residential parcels are left out. Source data: SDAT open
          data, pulled December 5, 2026.
        </p>
      </article>
      </div>
    </>
  );
}
