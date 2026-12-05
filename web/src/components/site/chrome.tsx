import Link from "next/link";
import { cn } from "@/lib/utils";

/** Two offset parcels: the assessed one, and the second look that doesn't quite agree. */
export function Logo({ className, size = 20 }: { className?: string; size?: number }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden className="shrink-0">
        <rect x="1.5" y="1.5" width="11" height="11" rx="3" className="fill-ink" />
        <rect x="7.5" y="7.5" width="11" height="11" rx="3" fill="none" stroke="var(--color-cool)" strokeWidth="1.6" />
      </svg>
      <span className="text-[15.5px] font-semibold tracking-[-0.035em] text-ink">Second Look</span>
    </span>
  );
}

const LINKS: [string, string][] = [
  ["Map", "/map"],
  ["Evidence", "/evidence"],
  ["Method", "/method"],
];

export function Nav({ current }: { current?: string }) {
  return (
    <header className="no-print sticky top-0 z-50 border-b border-white/[0.06] bg-page/70 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-4 px-4 md:px-6">
        <Link href="/" aria-label="Second Look home" className="rounded-md">
          <Logo />
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-1 text-[13.5px] sm:gap-5">
          {LINKS.map(([label, href]) => (
            <Link
              key={href}
              href={href}
              aria-current={current === href ? "page" : undefined}
              className={cn("rounded-md px-1.5 py-1 transition-colors hover:text-ink", current === href ? "text-ink" : "text-ink-3")}
            >
              {label}
            </Link>
          ))}
          <Link
            href="/#check"
            className="ml-1 hidden h-8 items-center rounded-full bg-ink px-3.5 text-[13px] font-medium text-page transition-colors hover:bg-white sm:inline-flex"
          >
            Check my home
          </Link>
        </nav>
      </div>
    </header>
  );
}

const FOOTER: [string, [string, string][]][] = [
  ["Product", [["Check a home", "/#check"], ["County map", "/map"]]],
  ["Proof", [["Evidence", "/evidence"], ["Method & limits", "/method"], ["Privacy choices", "/method#privacy"]]],
  ["Appeal", [["How to appeal", "/method#appeal"], ["Built with OpenAI tools", "/method#openai"]]],
];

export function Footer() {
  return (
    <footer className="no-print border-t border-white/[0.06]">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-14 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))] md:px-6">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-[12.5px] leading-relaxed text-ink-3">
            A free check of Prince George&apos;s County, Maryland property assessments, built for the UMD × Startup Shell × OpenAI Student Collective hackathon. Not an appraisal, not legal or tax advice, and not affiliated with SDAT or the county.
          </p>
        </div>
        {FOOTER.map(([h, links]) => (
          <div key={h}>
            <p className="text-[13px] font-medium text-ink">{h}</p>
            <ul className="mt-3 space-y-2">
              {links.map(([l, href]) => (
                <li key={href}>
                  <Link href={href} className="text-[13px] text-ink-3 transition-colors hover:text-ink">
                    {l}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </footer>
  );
}

/** Page wrapper for every route except the landing page. */
export function PageShell({ current, children, className }: { current?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <Nav current={current} />
      <main id="main" className={cn("mx-auto max-w-[1200px] px-4 pb-24 pt-10 md:px-6 md:pt-14", className)}>
        {children}
      </main>
      <Footer />
    </div>
  );
}

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("font-mono text-[11px] uppercase tracking-wide text-ink-3", className)}>{children}</p>;
}

export function PageTitle({ eyebrow, title, lede, children }: { eyebrow?: string; title: React.ReactNode; lede?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-10 md:mb-14">
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h1 className="title-rise mt-4 max-w-[900px] text-[38px] font-semibold leading-[1.03] tracking-[-0.045em] text-ink md:text-[56px]">{title}</h1>
      {lede && (
        <div className="title-rise mt-5 max-w-[640px] text-[16px] leading-relaxed text-ink-2" style={{ "--i": 1 } as React.CSSProperties}>
          {lede}
        </div>
      )}
      {children}
    </header>
  );
}

/** The hairline card (Shingle's one surface) with cursor light on its border. */
export function Panel({ className, children, as: As = "section", ...p }: React.HTMLAttributes<HTMLElement> & { as?: "section" | "div" | "article" }) {
  return (
    <As {...p} className={cn("spot rounded-[16px] border border-line bg-raised shadow-card", className)}>
      {children}
    </As>
  );
}

export function ExternalLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cn("underline decoration-white/20 underline-offset-[3px] transition-colors hover:text-ink hover:decoration-white/50", className)}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
