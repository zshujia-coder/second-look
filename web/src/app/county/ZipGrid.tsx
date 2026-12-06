"use client";
// The ZIP picker: every comparable ZIP as a card, filtered as you type (ZIP or place name).
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRightIcon, SearchIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export type ZipCard = { zip: string; place: string; flag: number | null; label: string };

export default function ZipGrid({ zips }: { zips: ZipCard[] }) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? zips.filter((z) => z.zip.includes(t) || z.place.toLowerCase().includes(t)) : zips;
  }, [q, zips]);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="relative w-full max-w-sm">
          <span className="visually-hidden">Filter ZIP codes by number or place</span>
          <SearchIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter by ZIP or place, e.g. 20774 or Bowie"
            className="h-10 w-full rounded-lg border border-input bg-card pr-3 pl-9 font-[inherit] text-sm text-foreground outline-none transition-colors duration-(--dur-2) placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </label>
        <span className="text-xs text-muted-foreground tabular" aria-live="polite">
          {shown.length} of {zips.length} ZIP codes
        </span>
      </div>
      <nav aria-label="ZIP code pages" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {shown.map((z) => (
          <Link key={z.zip} href={`/county/${z.zip}`} className="group/zip no-underline">
            <Card size="sm" className="h-full gap-2 px-3 py-3 transition-[box-shadow,background-color] duration-(--dur-2) group-hover/zip:bg-muted group-hover/zip:ring-input group-focus-visible/zip:ring-ring">
              <div className="flex items-center justify-between">
                <b className="text-base font-semibold text-foreground tabular">{z.zip}</b>
                <ArrowUpRightIcon aria-hidden="true" className="size-3.5 text-muted-foreground transition-colors group-hover/zip:text-primary" />
              </div>
              <span className="truncate text-xs text-fg-2">{z.place}</span>
              <Progress value={Math.min(100, ((z.flag ?? 0) / 0.1) * 100)} aria-hidden="true" className="[&_div_div]:bg-[var(--high)]" />
              <small className="text-xs text-muted-foreground tabular">{z.label} flagged</small>
            </Card>
          </Link>
        ))}
        {shown.length === 0 && <p className="col-span-full m-0 text-sm text-muted-foreground">No ZIP code matches &ldquo;{q}&rdquo;.</p>}
      </nav>
    </div>
  );
}
