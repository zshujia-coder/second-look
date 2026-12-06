import type { Metadata } from "next";
import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRightIcon, ArrowUpRightIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import PageHead from "@/components/PageHead";
import CountyMark from "@/components/CountyMark";
import AddressSearch from "@/components/AddressSearch";
import { meta } from "@/lib/server/store";

type Z = {
  zip: string;
  city: string;
  n_residential: number;
  median_assessment: number | null;
  median_ratio: number | null;
  pct_flagged: number | null;
  pct_flag2: number | null;
  homestead_gap_share: number | null;
  n_owner_occupied: number;
  lat: number | null;
  lon: number | null;
};
type Geo = { features: { properties: { zip: string }; geometry: { type: string; coordinates: number[][][] | number[][][][] } }[] };
const read = <T,>(f: string): T => JSON.parse(fs.readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "data", f), "utf8")) as T;
// same rule as the county page: too few homes, or mostly land, and a ZIP's shares swing on a handful of parcels
const usable = (z: Z) => z.n_residential >= 500 && (z.median_assessment ?? 0) >= 50000 && z.lat != null && z.lon != null;
const title = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
const pc = (v: number | null, d = 1) => (v == null ? "n/a" : `${(v * 100).toFixed(d)}%`);

export const dynamicParams = false;
export function generateStaticParams() {
  return read<Z[]>("zips.json")
    .filter(usable)
    .map((z) => ({ zip: z.zip }));
}

type Props = { params: Promise<{ zip: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { zip } = await params;
  const z = read<Z[]>("zips.json").find((r) => r.zip === zip);
  return { title: z ? `${title(z.city)} ${zip}: assessments compared, Second Look` : "ZIP not found: Second Look" };
}

export default async function ZipPage({ params }: Props) {
  const { zip } = await params;
  const all = read<Z[]>("zips.json");
  const z = all.find((r) => r.zip === zip);
  if (!z || !usable(z)) notFound();
  const geo = read<Geo>("zips.geojson");
  const f = geo.features.find((g) => g.properties.zip === zip);
  const polys = f ? (f.geometry.type === "Polygon" ? [f.geometry.coordinates as number[][][]] : (f.geometry.coordinates as number[][][][])) : null;
  const m = meta() as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const ok = all.filter(usable);
  // county-wide shares, weighted by each ZIP's residential parcels
  const wsum = (k: "pct_flag2" | "pct_flagged") => ok.reduce((s, r) => s + (r[k] ?? 0) * r.n_residential, 0) / ok.reduce((s, r) => s + r.n_residential, 0);
  const cFlag2 = wsum("pct_flag2");
  const cFlag1 = wsum("pct_flagged");
  const cHs = m.homestead?.share as number | undefined;
  const rank = [...ok].sort((a, b) => (b.pct_flag2 ?? 0) - (a.pct_flag2 ?? 0)).findIndex((r) => r.zip === zip) + 1;
  const near = ok
    .filter((r) => r.zip !== zip)
    .map((r) => ({ r, d: Math.hypot(((r.lon as number) - (z.lon as number)) * 0.78, (r.lat as number) - (z.lat as number)) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 4)
    .map((x) => x.r);
  const ratio = z.median_ratio;
  const city = title(z.city);
  const rows: { k: string; zip: number | null; county: number | null | undefined; tone: string }[] = [
    { k: "Flagged “looks high”: state value more than 7.3% above our estimate", zip: z.pct_flag2, county: cFlag2, tone: "var(--high)" },
    { k: "Worth a look or higher: state value above about 98.5% of our estimate", zip: z.pct_flagged, county: cFlag1, tone: "var(--look)" },
    { k: "Owner-occupied homes with no Homestead application on file", zip: z.homestead_gap_share, county: cHs, tone: "var(--act)" },
  ];
  const top = Math.max(...rows.flatMap((r) => [r.zip ?? 0, r.county ?? 0]), 0.01);

  return (
    <>
      <PageHead
        id="z-h"
        title={
          <>
            {city} <Badge variant="outline" className="h-auto px-2 py-0.5 align-middle text-[0.5em] tabular">{zip}</Badge>
          </>
        }
        lede={
          <>
            How the state&rsquo;s values in this ZIP compare with Second Look&rsquo;s independent estimates, as totals for the ZIP, never a single house. Search
            your own address below for your home&rsquo;s check, route and deadline.
          </>
        }
        aside={<CountyMark highlight={polys} title={`Prince George's County with ZIP ${zip} highlighted`} />}
        figs={[
          { v: z.n_residential.toLocaleString(), l: "residential parcels in this ZIP" },
          { v: z.n_owner_occupied.toLocaleString(), l: "owner-occupied" },
          { v: z.median_assessment ? `$${Math.round(z.median_assessment).toLocaleString()}` : "n/a", l: "median state value" },
          { v: `#${rank} of ${ok.length}`, l: "ZIPs by share flagged (1 = highest)" },
        ]}
      />

      <section className="wrap sec" aria-labelledby="cmp-h">
        <div className="grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
          <div>
            <h2 id="cmp-h" className="section-title">
              {city} next to the county
            </h2>
            {ratio != null && (
              <p className="ch-lede">
                For the median home here, the state&rsquo;s value is{" "}
                <b>
                  {Math.abs(Math.round((ratio - 1) * 100))}% {ratio >= 1 ? "above" : "below"}
                </b>{" "}
                Second Look&rsquo;s estimate (median ratio {ratio.toFixed(3)}). A low median doesn&rsquo;t clear any one home: flagged homes sit in almost every ZIP.
              </p>
            )}
          </div>
          <Card className="gap-0 py-0">
            <figure className="m-0">
              {rows.map((r, i) => (
                <div key={r.k} style={{ ["--tone" as string]: r.tone }}>
                  {i > 0 && <Separator />}
                  <div className="flex flex-col gap-3 px-5 py-4">
                    <p className="m-0 text-sm text-fg-2">{r.k}</p>
                    {[
                      { l: zip, v: r.zip, me: true },
                      { l: "County", v: r.county ?? null, me: false },
                    ].map((b) => (
                      <div key={b.l} className="grid grid-cols-[4rem_1fr_4rem] items-center gap-3 text-xs">
                        <span className={b.me ? "font-medium text-foreground tabular" : "text-muted-foreground"}>{b.l}</span>
                        <Progress value={((b.v ?? 0) / top) * 100} aria-hidden="true" className={b.me ? "[&_div_div]:bg-(--tone)" : "[&_div_div]:bg-fg-3"} />
                        <b className={b.me ? "text-right text-sm font-semibold text-(--tone) tabular" : "text-right text-sm font-medium text-fg-2 tabular"}>{pc(b.v)}</b>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              <figcaption className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
                County flag shares weight each comparable ZIP by its residential parcels. Homestead codes are read as explained on the county page.
              </figcaption>
            </figure>
          </Card>
        </div>
      </section>

      <section className="wrap sec cta" aria-labelledby="zs-h">
        <h2 id="zs-h" className="section-title">
          Check a home in {city}
        </h2>
        <AddressSearch />
        <p className="fine">
          Have a notice? The <Link href="/appeal">appeal guide</Link> has the four official routes and a deadline calculator.
        </p>
      </section>

      <section className="wrap sec" aria-labelledby="nb-h">
        <h2 id="nb-h" className="section-title">
          Nearby ZIP codes
        </h2>
        <nav className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-label="Nearby ZIP code pages">
          {near.map((r) => (
            <Link key={r.zip} href={`/county/${r.zip}`} className="group/zip no-underline">
              <Card size="sm" className="h-full gap-2 px-3 py-3 transition-[box-shadow,background-color] duration-(--dur-2) group-hover/zip:bg-muted group-hover/zip:ring-input">
                <div className="flex items-center justify-between">
                  <b className="text-base font-semibold text-foreground tabular">{r.zip}</b>
                  <ArrowUpRightIcon aria-hidden="true" className="size-3.5 text-muted-foreground transition-colors group-hover/zip:text-primary" />
                </div>
                <span className="truncate text-xs text-fg-2">{title(r.city)}</span>
                <Progress value={Math.min(100, ((r.pct_flag2 ?? 0) / 0.1) * 100)} aria-hidden="true" className="[&_div_div]:bg-[var(--high)]" />
                <small className="text-xs text-muted-foreground tabular">{pc(r.pct_flag2)} flagged</small>
              </Card>
            </Link>
          ))}
          <Link href="/county" className="group/zip no-underline">
            <Card size="sm" className="h-full justify-center gap-1 px-3 py-3 transition-colors duration-(--dur-2) group-hover/zip:bg-muted">
              <b className="flex items-center gap-1 text-base font-semibold text-primary">
                All ZIPs <ArrowRightIcon aria-hidden="true" className="size-4" />
              </b>
              <span className="text-xs text-fg-2">Maps and the full table</span>
            </Card>
          </Link>
        </nav>
      </section>
    </>
  );
}
