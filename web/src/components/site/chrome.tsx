import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** Two offset parcels: the assessed one, and the second look that doesn't quite agree. */
export function Logo({ className, size = 22 }: { className?: string; size?: number }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden className="shrink-0">
        <rect x="1" y="1" width="20" height="20" rx="6" className="fill-ink" />
        <rect x="5" y="5" width="8.5" height="8.5" rx="2.2" fill="#fff" />
        <rect x="8.5" y="8.5" width="8.5" height="8.5" rx="2.2" fill="none" stroke="var(--color-brand)" strokeWidth="1.6" className="[stroke:#8fa6ff]" />
      </svg>
      <span className="text-[16px] font-semibold tracking-[-0.03em] text-ink">Second Look</span>
    </span>
  );
}

const LINKS: [string, string][] = [
  ["Map", "/map"],
  ["Evidence", "/evidence"],
  ["Method", "/method"],
];

/** No bar: the nav sits on the page with no fill and no border (owner rule), inside the rails. */
export function Nav({ current }: { current?: string }) {
  return (
    <header className="no-print relative z-40">
      <div className="flex h-16 items-center justify-between gap-4 px-4 md:px-8">
        <Link href="/" aria-label="Second Look home" className="rounded-md">
          <Logo />
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-0.5 text-[14px] sm:gap-1">
          {LINKS.map(([label, href]) => (
            <Link
              key={href}
              href={href}
              aria-current={current === href ? "page" : undefined}
              className={cn(
                "rounded-md px-2 py-1.5 font-medium transition-colors duration-[var(--dur-1)] hover:bg-fill hover:text-ink sm:px-3",
                current === href ? "text-ink" : "text-ink-2",
              )}
            >
              {label}
            </Link>
          ))}
          <Link
            href="/#check"
            className="group ml-2 hidden h-9 items-center gap-1.5 rounded-lg bg-ink pl-3.5 pr-3 text-[14px] font-medium text-white shadow-[0_1px_2px_rgb(15_16_20/0.2),inset_0_1px_0_rgb(255_255_255/0.12)] transition-colors hover:bg-ink/85 sm:inline-flex"
          >
            Check my home
            <ArrowRight aria-hidden className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </nav>
      </div>
    </header>
  );
}

const FOOTER: [string, [string, string][]][] = [
  ["Product", [["Check a home", "/#check"], ["How it works", "/#how"], ["County map", "/map"]]],
  ["Proof", [["Evidence", "/evidence"], ["Method & limits", "/method"], ["Privacy choices", "/method#privacy"]]],
  ["Appeal", [["How to appeal", "/method#appeal"], ["Built with OpenAI tools", "/method#openai"]]],
];

export function Footer() {
  return (
    <footer className="no-print">
      <div className="rails">
        <div className="seam">
          <Joints />
          <div className="grid gap-10 px-4 py-14 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))] md:px-8">
            <div>
              <Logo />
              <p className="t-meta mt-4 max-w-xs">
                A free check of Prince George&apos;s County, Maryland property assessments, built for the UMD × Startup Shell × OpenAI Student Collective hackathon. Not an appraisal, not legal or tax advice, and not affiliated with SDAT or the county.
              </p>
            </div>
            {FOOTER.map(([h, links]) => (
              <div key={h}>
                <p className="text-[13px] font-semibold text-ink">{h}</p>
                <ul className="mt-3 space-y-2">
                  {links.map(([l, href]) => (
                    <li key={href}>
                      <Link href={href} className="text-[13px] text-ink-2 transition-colors hover:text-ink">
                        {l}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

/** The + marks where a section seam crosses the page rails. */
export function Joints() {
  return (
    <>
      <span aria-hidden className="joint -left-[6px]" />
      <span aria-hidden className="joint -right-[6px]" />
    </>
  );
}

/** A full-width band inside the rails, opened by a hairline seam with joints. */
export function Band({ children, className, id, seam = true, ...p }: React.HTMLAttributes<HTMLElement> & { seam?: boolean }) {
  return (
    <section id={id} {...p} className={cn(seam && "seam", "relative", className)}>
      {seam && <Joints />}
      {children}
    </section>
  );
}

/** Page wrapper for every route except the landing page. */
export function PageShell({ current, children, className }: { current?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <div className="rails">
        <Nav current={current} />
        <main id="main" className={cn("px-4 pb-24 pt-8 md:px-8 md:pt-12", className)}>
          {children}
        </main>
      </div>
      <Footer />
    </div>
  );
}

/** A small sentence-case label above a title. Not monospace, not uppercase. */
export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("t-label flex items-center gap-2 text-ink-3", className)}>{children}</p>;
}

export function PageTitle({ eyebrow, title, lede, children }: { eyebrow?: string; title: React.ReactNode; lede?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-10 md:mb-14">
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h1 className="t-h1 title-rise mt-3 max-w-[900px]">{title}</h1>
      {lede && (
        <div className="t-lede title-rise mt-5 max-w-[660px]" style={{ "--i": 1 } as React.CSSProperties}>
          {lede}
        </div>
      )}
      {children}
    </header>
  );
}

/** The one card surface: white, hairline, a whisper of shadow. */
export function Panel({ className, children, as: As = "section", ...p }: React.HTMLAttributes<HTMLElement> & { as?: "section" | "div" | "article" }) {
  return (
    <As {...p} className={cn("spot rounded-xl border border-line bg-raised shadow-card", className)}>
      {children}
    </As>
  );
}

export function ExternalLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cn("text-ink underline decoration-line-2 underline-offset-[3px] transition-colors hover:decoration-ink-3", className)}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
