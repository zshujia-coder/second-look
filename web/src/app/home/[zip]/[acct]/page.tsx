import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResultView } from "@/components/result/ResultView";
import { PageShell } from "@/components/site/chrome";

export const metadata: Metadata = { title: "Your assessment check", robots: { index: false } };

export default async function Page({ params, searchParams }: { params: Promise<{ zip: string; acct: string }>; searchParams: Promise<{ example?: string }> }) {
  const { zip, acct } = await params;
  const q = await searchParams;
  if (!/^\d{5}$/.test(zip) || !/^\d{6,14}$/.test(acct)) notFound();
  return (
    <PageShell>
      <ResultView zip={zip} acct={acct} example={q.example === "1"} />
    </PageShell>
  );
}
