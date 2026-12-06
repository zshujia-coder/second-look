"use client";

import { cn } from "@/lib/utils";
import { Kbd } from "./bits";

/**
 * "What to type" coaching for the address search (Stripe Checkout / Google Places style): a visible
 * line under the box that changes with the step, announced politely, plus the list's keyboard
 * footer and empty-state next steps. The example street is a real Prince George's County street
 * from streets.json (Baltimore Ave, 20740); no house number is ever suggested.
 */
export function SearchCoach({ phase, street, zip, count, className }: { phase: "street" | "number"; street?: string; zip?: string; count?: number; className?: string }) {
  return (
    <p aria-live="polite" data-guide-coach="" className={cn("t-meta mt-2", className)}>
      {phase === "street" ? (
        <>
          <span className="font-medium text-ink-2">Type your street name, then pick it from the list.</span> For example <Example>Baltimore Ave 20740</Example>
        </>
      ) : (
        <>
          <span className="font-medium text-ink-2">Now your house number</span> on {street ?? "this street"}
          {zip ? ` (${zip}` : ""}
          {zip && count ? `, ${count.toLocaleString("en-US")} ${count === 1 ? "parcel" : "parcels"})` : zip ? ")" : ""}: type it, or pick it from the list.
          <span className="hidden sm:inline">
            {" "}
            <Kbd>Esc</Kbd> changes the street.
          </span>
        </>
      )}
    </p>
  );
}

/** One line at the top of the open home list: the step, in the place the eye already is. */
export function NumberPrompt({ street }: { street: string }) {
  return (
    <p className="t-meta border-b border-line px-3 py-2">
      <span className="font-medium text-ink-2">Step 2:</span> type your house number to jump to it, or pick it from the homes on {street}.
    </p>
  );
}

function Example({ children }: { children: React.ReactNode }) {
  return <span className="whitespace-nowrap rounded-sm border border-line bg-fill px-1.5 py-px font-medium text-ink-2">{children}</span>;
}

/** Keyboard footer for the open list. Hidden on touch-sized screens, where there is no keyboard to hint at. */
export function SearchKeys({ picking }: { picking: "street" | "home" }) {
  return (
    <div aria-hidden className="hidden items-center gap-3 border-t border-line px-3 py-2 text-[11.5px] text-ink-3 sm:flex">
      <span className="inline-flex items-center gap-1">
        <Kbd>↑</Kbd>
        <Kbd>↓</Kbd> move
      </span>
      <span className="inline-flex items-center gap-1">
        <Kbd>↵</Kbd> {picking === "street" ? "pick street" : "open home"}
      </span>
      <span className="inline-flex items-center gap-1">
        <Kbd>Esc</Kbd> {picking === "street" ? "close" : "change street"}
      </span>
    </div>
  );
}

/** What to do when no street matches. */
export function NoStreet({ query }: { query: string }) {
  return (
    <div className="px-3 py-5 text-center">
      <p className="text-[13.5px] font-medium text-ink">No Prince George&apos;s County street matches “{query}”.</p>
      <ul className="t-meta mx-auto mt-2 max-w-sm space-y-1 text-left">
        <li>· Type just the street name, without “Street”, “Road” or the town.</li>
        <li>· Check the spelling: the list uses the state&apos;s records, like “Baltimore Ave”.</li>
        <li>· Only Prince George&apos;s County, Maryland homes are included.</li>
      </ul>
    </div>
  );
}

/** What to do when no house number on the chosen street matches. */
export function NoNumber({ street, typed }: { street: string; typed: string }) {
  return (
    <div className="px-3 py-5 text-center">
      <p className="text-[13.5px] font-medium text-ink">
        No house number on {street} starts with “{typed}”.
      </p>
      <p className="t-meta mx-auto mt-2 max-w-sm">
        Delete a digit to see more of the street. Long streets are listed once per zip code: to try another, tap the street name in the box (or press Esc) and pick
        it again with a different zip.
      </p>
    </div>
  );
}
