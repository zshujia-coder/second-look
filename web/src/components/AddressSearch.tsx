"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { loadManifest, loadStreets, searchAddress, type SearchResult } from "@/lib/client";
import { titleAddr } from "@/lib/parcel";

type Status = "idle" | "loading" | "ready" | "error";

const city = (c: string | null) => (c ? c.toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase()) : "");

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
  const input = useRef<HTMLInputElement>(null);

  const warm = () => {
    loadStreets().catch(() => {});
    loadManifest().catch(() => {});
  };

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runSearch = (value: string) => {
    const text = value.trim();
    if (timer.current) clearTimeout(timer.current);
    const my = ++seq.current;
    if (text.length < 3) {
      setRes(null);
      setStatus("idle");
      return;
    }
    setStatus("loading");
    timer.current = setTimeout(() => {
      searchAddress(text)
        .then((r) => {
          if (my !== seq.current) return;
          setRes(r);
          setStatus("ready");
          setActive(r.kind === "none" ? -1 : 0);
          setOpen(true);
        })
        .catch(() => {
          if (my !== seq.current) return;
          setStatus("error");
          setOpen(true);
        });
    }, 140);
  };
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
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
      setOpen(false);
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
    setGoing(h.acct);
    setOpen(false);
    router.push(`/home/${h.zip}/${h.acct}`);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(items.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (open && active >= 0 && active < items.length) choose(active);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const listId = `${id}-list`;
  const optId = (i: number) => `${id}-opt-${i}`;
  let stateMsg: string | null = null;
  if (status === "error") stateMsg = "Couldn't load the address list. Check your connection and try again.";
  else if (res?.kind === "none") {
    stateMsg =
      res.reason === "outside"
        ? "That ZIP code isn't in Prince George's County. Second Look covers Prince George's County, Maryland only."
        : res.reason === "no_number"
          ? "Found the street, but not that house number. Check the number, or pick the street to see its homes."
          : "No Prince George's County street matches. Try the street name only, like \"Edgewood Rd\".";
  }

  return (
    <div className="search">
      <label className="label" htmlFor={`${id}-in`}>
        Property address in Prince George&rsquo;s County
      </label>
      <input
        ref={input}
        id={`${id}-in`}
        className="input"
        type="text"
        inputMode="search"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="e.g. 5010 Edgewood Rd"
        role="combobox"
        data-guide="search-input"
        aria-expanded={open && (items.length > 0 || !!stateMsg)}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 && items.length ? optId(active) : undefined}
        aria-describedby={`${id}-hint`}
        value={q}
        autoFocus={autoFocus}
        onFocus={() => {
          warm();
          if (res) setOpen(true);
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
            : status === "ready" && res?.kind === "homes"
              ? res.askUnit
                ? `This address has several units. Add your unit number (for example "${q.trim()} 507"), or pick one below.`
                : `${res.items.length} match${res.items.length === 1 ? "" : "es"}. Use the arrow keys and Enter, or tap one.`
              : status === "ready" && res?.kind === "streets"
                ? res.numberMissing
                  ? `No house number ${res.numberMissing} found. Check the number, or pick a street to see its homes.`
                  : "Pick the street, then add the house number."
                : stateMsg ?? "Matches as you type. Nothing you type is stored."}
      </p>
      {open && (items.length > 0 || stateMsg) && (
        <ul className="listbox" id={listId} role="listbox" aria-label="Matching addresses">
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
