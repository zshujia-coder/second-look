"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { loadManifest, loadStreets, searchAddress, type SearchResult } from "@/lib/client";
import { titleAddr } from "@/lib/parcel";

type Status = "idle" | "short" | "loading" | "ready" | "error";

const MIN = 3; // characters before a search runs
const DEBOUNCE = 120; // ms after the last keystroke
const CACHE_MAX = 60;

const city = (c: string | null) => (c ? c.toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase()) : "");
const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

// recent answers, shared by every search box on the page; a repeat query (backspace, retype) answers instantly
const cache = new Map<string, SearchResult>();
function remember(k: string, r: SearchResult) {
  cache.delete(k);
  cache.set(k, r);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string);
}

export default function AddressSearch({ autoFocus = false }: { autoFocus?: boolean }) {
  const router = useRouter();
  const id = useId();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [res, setRes] = useState<SearchResult | null>(null);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const [going, setGoing] = useState<string | null>(null);
  const seq = useRef(0);
  const ctrl = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingEnter = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  const warm = () => {
    loadStreets().catch(() => {});
    loadManifest().catch(() => {});
  };

  const go = (acct: string, zip: string) => {
    setGoing(acct);
    setOpen(false);
    router.push(`/home/${zip}/${acct}`);
  };

  // a result for the CURRENT query only: older responses are aborted and ignored by sequence number
  const land = (r: SearchResult) => {
    setRes(r);
    setStatus("ready");
    setActive(r.kind === "none" ? -1 : 0);
    setOpen(true);
    if (pendingEnter.current) {
      pendingEnter.current = false;
      if (r.kind === "homes" && r.items.length === 1) go(r.items[0].acct, r.items[0].zip);
    }
  };

  const runSearch = (value: string) => {
    const text = value.trim();
    const key = norm(text);
    if (timer.current) clearTimeout(timer.current);
    ctrl.current?.abort();
    ctrl.current = null;
    const my = ++seq.current;
    if (text.length < MIN) {
      pendingEnter.current = false;
      setRes(null);
      setActive(-1);
      setStatus(text.length ? "short" : "idle");
      return;
    }
    const hit = cache.get(key);
    if (hit) {
      land(hit);
      return;
    }
    setStatus("loading");
    timer.current = setTimeout(() => {
      const c = new AbortController();
      ctrl.current = c;
      searchAddress(text, c.signal)
        .then((r) => {
          remember(key, r);
          if (my !== seq.current) return;
          land(r);
        })
        .catch(() => {
          if (my !== seq.current || c.signal.aborted) return;
          pendingEnter.current = false;
          setStatus("error");
          setOpen(true);
        });
    }, DEBOUNCE);
  };
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      ctrl.current?.abort();
    },
    [],
  );
  const setQuery = (value: string) => {
    setQ(value);
    runSearch(value);
  };

  const items = res && res.kind !== "none" ? res.items : [];
  const choose = (i: number) => {
    if (!res || res.kind === "none") return;
    if (res.kind === "streets") {
      const s = res.items[i];
      setQuery(` ${titleAddr(s.street)} ${s.zip}`);
      setOpen(true);
      requestAnimationFrame(() => {
        const el = input.current;
        if (el) {
          el.focus();
          el.setSelectionRange(0, 0);
        }
      });
      return;
    }
    const h = res.items[i];
    go(h.acct, h.zip);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const n = items.length;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      if (n) setActive((a) => (a + 1) % n);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      if (n) setActive((a) => (a <= 0 ? n - 1 : a - 1));
    } else if (e.key === "Home" && open && n) {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End" && open && n) {
      e.preventDefault();
      setActive(n - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (status === "loading") {
        // typed fast and pressed Enter before the list landed: open it if it lands on exactly one home
        pendingEnter.current = true;
        return;
      }
      if (open && active >= 0 && active < n) choose(active);
      else if (res?.kind === "homes" && n === 1) choose(0);
    } else if (e.key === "Escape") {
      if (open) setOpen(false);
      else if (q) setQuery("");
    }
  };

  const listId = `${id}-list`;
  const optId = (i: number) => `${id}-opt-${i}`;
  let stateMsg: string | null = null;
  if (status === "error") stateMsg = "Couldn't load the address list. Check your connection and try again.";
  else if (status === "short") stateMsg = `Keep typing: ${MIN - q.trim().length} more character${MIN - q.trim().length === 1 ? "" : "s"}, like "5010 Edge".`;
  else if (status === "ready" && res?.kind === "none") {
    stateMsg =
      res.reason === "outside"
        ? "That ZIP code isn't in Prince George's County. Second Look covers Prince George's County, Maryland only."
        : res.reason === "no_number"
          ? "Found the street, but not that house number. Check the number, or pick the street to see its homes."
          : "No Prince George's County street matches. Try the street name only, like \"Edgewood Rd\", or an 11-digit SDAT account number.";
  }
  const loadingFirst = status === "loading" && items.length === 0;
  const showList = open && (items.length > 0 || !!stateMsg || loadingFirst);

  return (
    <div className="search" data-open={showList ? "true" : undefined}>
      <label className="label" htmlFor={`${id}-in`}>
        Property address in Prince George&rsquo;s County
      </label>
      <input
        ref={input}
        id={`${id}-in`}
        className="input"
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="e.g. 5010 Edgewood Rd"
        role="combobox"
        data-guide="search-input"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 && items.length ? optId(active) : undefined}
        aria-describedby={`${id}-hint`}
        value={q}
        autoFocus={autoFocus}
        onFocus={() => {
          warm();
          if (res || status === "short") setOpen(true);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onKeyDown={onKey}
      />
      <p id={`${id}-hint`} className="search-hint" aria-live="polite">
        {going
          ? "Opening the record…"
          : status === "loading"
            ? "Searching county records…"
            : status === "short"
              ? `Keep typing: results start at ${MIN} characters.`
              : status === "ready" && res?.kind === "homes"
                ? res.askUnit
                  ? `This address has several units. Add your unit number (for example "${q.trim()} 507"), or pick one below.`
                  : res.street
                    ? `${res.street.n.toLocaleString()} homes on ${titleAddr(res.street.street)}. Pick yours, or type the house number at the start.`
                    : `${res.items.length} match${res.items.length === 1 ? "" : "es"}. Use the arrow keys and Enter, or tap one.`
                : status === "ready" && res?.kind === "streets"
                  ? res.numberMissing
                    ? `No house number ${res.numberMissing} found. Check the number, or pick a street to see its homes.`
                    : "Pick the street, then add the house number."
                  : stateMsg ?? "Matches as you type. Nothing you type is stored."}
      </p>
      {showList && (
        <ul className="listbox" id={listId} role="listbox" aria-label="Matching addresses" aria-busy={status === "loading"} data-loading={status === "loading" ? "true" : undefined}>
          {loadingFirst &&
            [0, 1, 2].map((k) => (
              <li key={`sk${k}`} className="state skel" role="option" aria-selected="false" aria-disabled="true" aria-label={k === 0 ? "Searching county records" : undefined}>
                <span className="skel-a" aria-hidden="true" />
                <span className="skel-b" aria-hidden="true" />
              </li>
            ))}
          {stateMsg && (
            <li className="state" role="option" aria-selected="false" aria-disabled="true">
              {stateMsg}
              {status === "error" && (
                <button type="button" className="linkbtn" onMouseDown={(e) => e.preventDefault()} onClick={() => runSearch(q)}>
                  Try again
                </button>
              )}
            </li>
          )}
          {res?.kind === "homes" &&
            res.items.map((h, i) => (
              <li
                key={h.acct}
                id={optId(i)}
                data-guide={i === 0 ? "search-option" : undefined}
                data-kind="home"
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(i)}
              >
                <span className="a">{titleAddr(h.addr)}</span>
                <span className="b">
                  {city(h.city)} {h.zip}
                  {h.modeled ? "" : `. ${h.use ?? "Not a modeled home"}: assessment and routes only`}
                </span>
              </li>
            ))}
          {res?.kind === "streets" &&
            res.items.map((s, i) => (
              <li
                key={s.street + s.zip}
                id={optId(i)}
                data-guide={i === 0 ? "search-option" : undefined}
                data-kind="street"
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(i)}
              >
                <span className="a">{titleAddr(s.street)}</span>
                <span className="b">
                  {city(s.city)} {s.zip}, {s.n.toLocaleString()} {s.n === 1 ? "property" : "properties"}
                </span>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
