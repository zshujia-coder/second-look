import Link from "next/link";
import { PageShell } from "@/components/site/chrome";
import { AsciiCounty } from "@/components/site/county";

export default function NotFound() {
  return (
    <PageShell>
      <div className="grid min-h-[60vh] items-center gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <p className="t-label">Error 404</p>
          <h1 className="t-h1 mt-3">No parcel at this address</h1>
          <p className="t-body mt-4 max-w-[460px]">The page you followed doesn&apos;t exist. If you were looking for a home, search for it by street address instead.</p>
          <div className="mt-8 flex flex-wrap gap-2 text-[14px]">
            <Link href="/#check" className="inline-flex h-10 items-center rounded-lg bg-ink px-4 font-medium text-white shadow-card transition-colors hover:bg-ink/85">
              Check a home
            </Link>
            <Link href="/evidence" className="inline-flex h-10 items-center rounded-lg border border-line-2 bg-raised px-4 font-medium text-ink shadow-card transition-colors hover:bg-fill">
              See the evidence
            </Link>
          </div>
        </div>
        <div className="bg-dots hidden h-full min-h-[600px] place-items-center rounded-2xl border border-line md:grid">
          <AsciiCounty cols={44} size={10} className="text-ink-2" />
        </div>
      </div>
    </PageShell>
  );
}
