"use client";

import { BookOpen, HelpCircle } from "lucide-react";
import Link from "next/link";
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useMeta } from "@/lib/data";
import type { Meta } from "@/lib/types";
import { cn } from "@/lib/utils";
import { GLOSSARY_ORDER, define, type Definition, type TermKey } from "./glossary";

function useM(): Meta | null {
  const meta = useMeta();
  return meta.status === "ready" ? meta.data : null;
}

function More({ d }: { d: Definition }) {
  if (!d.more) return null;
  const ext = /^https?:/.test(d.more.href);
  const cls = "t-meta inline-flex text-brand underline decoration-brand/30 underline-offset-[3px] hover:decoration-brand";
  return ext ? (
    <a href={d.more.href} target="_blank" rel="noopener noreferrer" className={cls}>
      {d.more.label}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  ) : (
    <Link href={d.more.href} className={cls}>
      {d.more.label}
    </Link>
  );
}

/**
 * A jargon word with a plain definition one tap away. Hover (desktop) or tap/Enter (anywhere) opens
 * it. Same text everywhere: it comes from glossary.ts.
 */
export function Term({ k, children, className }: { k: TermKey; children?: React.ReactNode; className?: string }) {
  const m = useM();
  const d = define(k, m);
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={350}
        className={cn(
          "cursor-help rounded-sm text-inherit underline decoration-ink-3/60 decoration-dotted decoration-[1.5px] underline-offset-[3px] transition-colors duration-(--dur-1) hover:decoration-brand",
          className,
        )}
      >
        {children ?? d.term}
      </PopoverTrigger>
      <PopoverContent side="top" className="w-[min(20rem,calc(100vw-24px))] gap-1.5 rounded-xl border border-line bg-raised p-3.5 shadow-pop ring-0">
        <PopoverTitle className="text-[13.5px] font-semibold text-ink">{d.term}</PopoverTitle>
        <PopoverDescription className="t-small">{d.def}</PopoverDescription>
        <More d={d} />
      </PopoverContent>
    </Popover>
  );
}

/** "What do these mean?" chips under a section: the terms that section uses. */
export function TermRow({ terms, className }: { terms: TermKey[]; className?: string }) {
  const m = useM();
  return (
    <div className={cn("no-print flex flex-wrap items-center gap-1.5", className)} data-guide-terms="">
      <span className="t-meta mr-0.5 inline-flex items-center gap-1">
        <HelpCircle aria-hidden className="size-3.5" /> What these mean:
      </span>
      {terms.map((k) => (
        <Term key={k} k={k} className="rounded-sm border border-line bg-raised px-2 py-0.5 text-[12px] text-ink-2 no-underline hover:border-line-2 hover:text-ink">
          {define(k, m).term}
        </Term>
      ))}
    </div>
  );
}

/** Every term on one sheet, from the journey bar. */
export function GlossarySheet({ triggerClassName, label = "Glossary" }: { triggerClassName?: string; label?: string }) {
  const m = useM();
  return (
    <Sheet>
      <SheetTrigger className={triggerClassName} aria-label="Glossary: plain definitions">
        <BookOpen aria-hidden className="size-4" />
        <span className="hidden md:inline">{label}</span>
      </SheetTrigger>
      <SheetContent side="right" className="w-[min(26rem,100vw)] overflow-y-auto border-line bg-raised sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="text-[17px] font-semibold text-ink">The words on this page, in plain English</SheetTitle>
          <SheetDescription className="t-small">Figures come from the same data files as the result. Not legal or tax advice.</SheetDescription>
        </SheetHeader>
        <dl className="space-y-4 px-4 pb-8">
          {GLOSSARY_ORDER.map((k) => {
            const d = define(k, m);
            return (
              <div key={k} className="border-t border-line pt-3">
                <dt className="text-[14px] font-semibold text-ink">{d.term}</dt>
                <dd className="t-small mt-1">{d.def}</dd>
                {d.more && (
                  <dd className="mt-1">
                    <More d={d} />
                  </dd>
                )}
              </div>
            );
          })}
        </dl>
      </SheetContent>
    </Sheet>
  );
}
