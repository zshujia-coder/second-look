"use client";

import { Command as CommandPrimitive } from "cmdk";
import { ArrowRight, Building2, Home, Loader2, MapPin, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { NoNumber, NoStreet, NumberPrompt, SearchCoach, SearchKeys } from "@/components/guide/SearchCoach";
import { Command, CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";
import { buildStreetIndex, displayAddr, matchStreets, parcelsOnStreet, parseQuery, type StreetHit, type StreetIndex } from "@/lib/address";
import { loadIndex, loadShard, useStreets, useZips } from "@/lib/data";
import { usd } from "@/lib/format";
import { pickExample } from "@/lib/shard";
import type { IndexRow } from "@/lib/split";
import { cn } from "@/lib/utils";
import { VERDICT, verdictKey } from "@/lib/verdict";

type Picked = { hit: StreetHit; rows: IndexRow[] | null; index: StreetIndex<IndexRow> | null; error?: string };

const MAX_HOMES = 60;

/**
 * Two steps, one box: type a street (matched against streets.json), pick it, then the zip's shard
 * loads and the box lists the homes on that street; type the house number to narrow. A number typed
 * up front (house number before the street) carries over, and a single match opens directly.
 */
export function AddressSearch({ className, autoFocus, size = "lg", id }: { className?: string; autoFocus?: boolean; size?: "lg" | "md"; id?: string }) {
  const router = useRouter();
  const streets = useStreets();
  const zips = useZips();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [numQuery, setNumQuery] = useState("");
  const [navigating, setNavigating] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const hintId = useId();

  const city = useMemo(() => {
    const m = new Map<string, string>();
    if (zips.status === "ready") for (const z of zips.data) if (z.city) m.set(z.zip, z.city);
    return m;
  }, [zips]);

  const parsed = useMemo(() => parseQuery(query), [query]);
  const hits = useMemo(() => (streets.status === "ready" && !picked ? matchStreets(streets.data.rows, parsed, 8) : []), [streets, parsed, picked]);

  const homes = useMemo(() => {
    if (!picked?.index) return [];
    const q = parseQuery(`${numQuery} X`);
    const num = q.number ?? (numQuery.trim().match(/^\d+[A-Z]?/i)?.[0].toUpperCase() ?? null);
    return parcelsOnStreet(picked.index, picked.hit.street, num, q.unit);
  }, [picked, numQuery]);

  // Close on outside click.
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  const go = (p: IndexRow, zip: string) => {
    setNavigating(p.acct);
    router.push(`/home/${zip}/${p.acct}`);
  };

  const pickStreet = async (hit: StreetHit) => {
    const carry = [parsed.number, parsed.unit ? `#${parsed.unit}` : null].filter(Boolean).join(" ");
    setPicked({ hit, rows: null, index: null });
    setNumQuery(carry);
    setOpen(true);
    inputRef.current?.focus();
    try {
      const rows = await loadIndex(hit.zip);
      const index = buildStreetIndex(rows);
      setPicked({ hit, rows, index });
      if (parsed.number) {
        const only = parcelsOnStreet(index, hit.street, parsed.number, parsed.unit);
        const exact = only.filter((p) => p.addr.startsWith(parsed.number + " "));
        if (exact.length === 1) go(exact[0], hit.zip);
      }
    } catch (e) {
      setPicked({ hit, rows: null, index: null, error: String((e as Error)?.message ?? e) });
    }
  };

  /** The button does what Enter does: take the top street, or open the only matching home. */
  const submit = () => {
    if (!picked && hits.length) return void pickStreet(hits[0]);
    if (picked && homes.length === 1) return go(homes[0], picked.hit.zip);
    setOpen(true);
    inputRef.current?.focus();
  };

  const clearStreet = () => {
    setPicked(null);
    setNumQuery("");
    setOpen(true);
    inputRef.current?.focus();
  };

  const value = picked ? numQuery : query;
  const setValue = (v: string) => {
    setOpen(true);
    if (picked) setNumQuery(v);
    else setQuery(v);
  };

  const showList = open && (picked != null || query.trim().length >= 2);
  const big = size === "lg";

  return (
    // guide mount point (COORDINATION.md §8): data-guide="search" + the coaching line below the box
    <div data-guide="search" className={cn("w-full", className)}>
    <div ref={boxRef} className="relative w-full">
      <Command shouldFilter={false} loop label="Find your home" className="overflow-visible rounded-none bg-transparent p-0">
        <div
          className={cn(
            "group/search relative flex items-center gap-2 rounded-xl border border-line-2 bg-raised pl-4 pr-1.5 shadow-[0_1px_2px_rgb(15_16_20/0.05),0_6px_20px_-10px_rgb(15_16_20/0.12)] transition-[border-color,box-shadow] duration-[var(--dur-2)] hover:border-ink-3/50 focus-within:border-brand focus-within:shadow-[0_0_0_4px_rgb(35_70_216/0.12),0_6px_20px_-10px_rgb(15_16_20/0.12)]",
            big ? "h-[60px]" : "h-12",
          )}
        >
          <Search aria-hidden className="size-[18px] shrink-0 text-ink-3" strokeWidth={1.75} />
          {picked && (
            <button
              type="button"
              onClick={clearStreet}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-brand/20 bg-brand-soft py-1 pl-2.5 pr-1.5 text-[13px] font-medium text-brand transition-colors hover:border-brand/45"
              aria-label={`Change street: ${displayAddr(picked.hit.street)}, ${picked.hit.zip}`}
            >
              <span className="max-w-[9rem] truncate sm:max-w-[14rem]">{displayAddr(picked.hit.street)}</span>
              <span className="tabular text-[12px] text-brand/75">{picked.hit.zip}</span>
              <X aria-hidden className="size-3.5 opacity-70" />
            </button>
          )}
          <CommandPrimitive.Input
            ref={inputRef}
            id={id}
            value={value}
            onValueChange={setValue}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                if (picked && !numQuery) clearStreet();
                else setOpen(false);
              }
              if (e.key === "Backspace" && picked && !numQuery) clearStreet();
            }}
            autoFocus={autoFocus}
            placeholder={picked ? "House number (and unit)…" : "Your street address and zip"}
            aria-describedby={hintId}
            autoComplete="off"
            spellCheck={false}
            className={cn("h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-3", big ? "text-[16.5px]" : "text-[15px]")}
          />
          {streets.status === "loading" && <Loader2 aria-label="Loading streets" className="size-4 shrink-0 animate-spin text-ink-3" />}
          <button
            type="button"
            onClick={submit}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-ink font-medium text-white shadow-[0_1px_2px_rgb(15_16_20/0.2),inset_0_1px_0_rgb(255_255_255/0.12)] transition-colors hover:bg-ink/85",
              big ? "h-11 px-4 text-[14.5px]" : "h-9 px-3 text-[13.5px]",
            )}
          >
            <span className="hidden sm:inline">{picked ? "Find my home" : "Search"}</span>
            <ArrowRight aria-hidden className="size-4" />
            <span className="sr-only sm:hidden">{picked ? "Find my home" : "Search"}</span>
          </button>
        </div>
        <p id={hintId} className="sr-only">
          Type your street, choose it from the list, then choose your house number. Prince George&apos;s County, Maryland addresses only.
        </p>

        {/* always mounted so the input's aria-controls points at a real listbox; hidden when closed */}
        {(
          <div hidden={!showList} className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-line bg-raised shadow-float">
            {picked?.rows && <NumberPrompt street={displayAddr(picked.hit.street)} />}
            <CommandList className="max-h-[min(22rem,55vh)] p-1.5">
              {!picked && streets.status === "building" && <StatusRow icon={Loader2} spin text="The street list is still being built by the data pipeline. It will appear here automatically." />}
              {!picked && streets.status === "error" && <StatusRow icon={X} text={`Couldn't load the street list: ${streets.error}`} />}
              {!picked && streets.status === "ready" && (
                <>
                  <CommandEmpty className="py-0">
                    <NoStreet query={parsed.street || query} />
                  </CommandEmpty>
                  {hits.length > 0 && (
                    <CommandGroup heading="Streets">
                      {hits.map((h) => (
                        <CommandItem key={`${h.street}|${h.zip}`} value={`${h.street}|${h.zip}`} onSelect={() => pickStreet(h)} className="gap-3 rounded-[10px] px-3 py-2.5 data-selected:bg-fill">
                          <MapPin aria-hidden className="size-4 text-ink-3" strokeWidth={1.75} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14px] text-ink">
                              {parsed.number && <span className="text-ink-2">{parsed.number} </span>}
                              {displayAddr(h.street)}
                            </span>
                            <span className="block truncate text-[12px] text-ink-3">
                              {city.get(h.zip) ? `${displayAddr(city.get(h.zip)!)}, MD ` : "MD "}
                              {h.zip}
                            </span>
                          </span>
                          <span className="tabular shrink-0 text-[12px] text-ink-3">
                            {h.count.toLocaleString()} {h.count === 1 ? "parcel" : "parcels"}
                          </span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  )}
                </>
              )}

              {picked && !picked.rows && !picked.error && <StatusRow icon={Loader2} spin text={`Loading homes in ${picked.hit.zip}…`} />}
              {picked?.error && <StatusRow icon={X} text={/404|parcels/.test(picked.error) ? `Homes in ${picked.hit.zip} are still being built. Try again in a few minutes.` : `Couldn't load ${picked.hit.zip}: ${picked.error}`} />}
              {picked?.rows && (
                <>
                  <CommandEmpty className="py-0">
                    <NoNumber street={displayAddr(picked.hit.street)} typed={numQuery} />
                  </CommandEmpty>
                  {homes.length > 0 && (
                    <CommandGroup heading={`${homes.length.toLocaleString()} ${homes.length === 1 ? "parcel" : "parcels"} on ${displayAddr(picked.hit.street)}`}>
                      {homes.slice(0, MAX_HOMES).map((p) => {
                        const v = VERDICT[verdictKey(p.flag)];
                        const res = p.flag != null;
                        return (
                          <CommandItem key={p.acct} value={p.acct} onSelect={() => go(p, picked.hit.zip)} className="gap-3 rounded-[10px] px-3 py-2.5 data-selected:bg-fill">
                            {res ? <Home aria-hidden className="size-4 text-ink-3" strokeWidth={1.75} /> : <Building2 aria-hidden className="size-4 text-ink-3" strokeWidth={1.75} />}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[14px] text-ink">{displayAddr(p.addr)}</span>
                              <span className="block truncate text-[12px] text-ink-3">
                                {p.use?.replace(/\s*\(.*\)$/, "") ?? "Parcel"} · assessed {usd(p.assess_cur)}
                              </span>
                            </span>
                            {navigating === p.acct ? <Loader2 aria-hidden className="size-4 animate-spin text-ink-3" /> : res ? <VerdictDot tone={v.tone} label={v.label} /> : <span className="text-[11.5px] text-ink-3">not modelled</span>}
                          </CommandItem>
                        );
                      })}
                      {homes.length > MAX_HOMES && <p className="px-3 py-2 text-[12px] text-ink-3">Type the house number to see the other {(homes.length - MAX_HOMES).toLocaleString()}.</p>}
                    </CommandGroup>
                  )}
                </>
              )}
            </CommandList>
            {(picked?.rows || (!picked && streets.status === "ready")) && <SearchKeys picking={picked ? "home" : "street"} />}
          </div>
        )}
      </Command>
    </div>
      <SearchCoach phase={picked ? "number" : "street"} street={picked ? displayAddr(picked.hit.street) : undefined} zip={picked?.hit.zip} count={picked?.hit.count} />
    </div>
  );
}

function StatusRow({ icon: Icon, text, spin }: { icon: typeof Loader2; text: string; spin?: boolean }) {
  return (
    <div role="status" className="flex items-center gap-3 px-3 py-4 text-[13.5px] text-ink-2">
      <Icon aria-hidden className={cn("size-4 shrink-0 text-ink-3", spin && "animate-spin")} />
      {text}
    </div>
  );
}

export function VerdictDot({ tone, label }: { tone: "cool" | "flare" | "amber" | "neutral"; label: string }) {
  const c = tone === "amber" ? "bg-amber" : tone === "flare" ? "bg-flare" : tone === "cool" ? "bg-cool" : "bg-ink-3";
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-[11.5px] text-ink-2">
      <span aria-hidden className={cn("size-1.5 rounded-full", c)} />
      {label}
    </span>
  );
}

/** "Try a real example": picks a flagged 20740 home from the live shard at click time. */
export function TryExample({ className, zip = "20740" }: { className?: string; zip?: string }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "loading" | "none" | "error">("idle");
  const run = async () => {
    setState("loading");
    try {
      const p = pickExample(await loadShard(zip));
      if (!p) return setState("none");
      router.push(`/home/${zip}/${p.acct}?example=1`);
    } catch {
      setState("error");
    }
  };
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-2", className)}>
      <button
        type="button"
        onClick={run}
        data-guide="example"
        onPointerEnter={() => void loadShard(zip).catch(() => {})}
        onFocus={() => void loadShard(zip).catch(() => {})}
        disabled={state === "loading"}
        className="group inline-flex h-9 items-center gap-2 rounded-lg border border-line-2 bg-raised px-3.5 text-[14px] font-medium text-ink shadow-card transition-colors hover:border-ink-3/60 hover:bg-fill disabled:opacity-70"
      >
        {state === "loading" ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <span aria-hidden className="size-2 rounded-full bg-amber ring-[3px] ring-amber/15" />}
        Try a real example
        <ArrowRight aria-hidden className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
      </button>
      <span role="status" className="text-[12px] text-ink-3">
        {state === "none" && `No flagged home in ${zip} yet.`}
        {state === "error" && `The ${zip} data is still building. Try again shortly.`}
      </span>
    </span>
  );
}
