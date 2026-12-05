import Link from "next/link";
import { PageShell } from "@/components/site/chrome";

export default function NotFound() {
  return (
    <PageShell>
      <div className="grid min-h-[56vh] place-items-center text-center">
        <div>
          <p aria-hidden className="font-mono text-[13px] leading-[1.15] tracking-[0.2em] text-ink-3 whitespace-pre">{"┌───┐\n│ ? └──┐\n└──┐   │\n   └───┘"}</p>
          <p className="mt-6 font-mono text-[11px] uppercase tracking-wide text-ink-3">404</p>
          <h1 className="mt-2 text-[34px] font-semibold tracking-[-0.04em] text-ink md:text-[44px]">No parcel at this address</h1>
          <p className="mx-auto mt-3 max-w-[460px] text-[15px] leading-relaxed text-ink-2">The page you followed doesn&apos;t exist. If you were looking for a home, search for it by street address instead.</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3 text-[14px]">
            <Link href="/#check" className="rounded-full bg-ink px-4 py-2 font-medium text-page transition-opacity hover:opacity-90">
              Check a home
            </Link>
            <Link href="/evidence" className="rounded-full px-4 py-2 text-ink-2 ring-1 ring-white/15 transition-colors hover:text-ink">
              See the evidence
            </Link>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
