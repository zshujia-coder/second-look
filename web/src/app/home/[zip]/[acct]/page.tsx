import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { zipOfAcct } from "@/lib/server/store";
import Result from "@/components/Result";
import { getEvidence } from "@/lib/server/api";
import { readInitial } from "@/lib/server/params";
import { titleAddr } from "@/lib/parcel";

type Props = { params: Promise<{ zip: string; acct: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { zip, acct } = await params;
  const r = getEvidence(acct, zip, {});
  return { title: r.ok ? `${titleAddr(r.parcel.addr)}: Second Look` : "Home not found: Second Look" };
}

export default async function HomePage({ params, searchParams }: Props) {
  const { zip, acct } = await params;
  const initial = readInitial(await searchParams);
  const r = /^\d{11}$/.test(acct) ? getEvidence(acct, zip, { notice_date: initial.notice, purchase_date: initial.purchase }) : null;
  if (!r || !r.ok) {
    // right account, wrong ZIP in the link: send to the right page, keeping the query
    const z = /^\d{11}$/.test(acct) ? zipOfAcct(acct) : null;
    if (z && z !== zip) {
      const sp = new URLSearchParams(Object.entries(await searchParams).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : []))).toString();
      redirect(`/home/${z}/${acct}${sp ? "?" + sp : ""}`);
    }
    notFound();
  }
  const { ok: _ok, ...ev } = r;
  void _ok;
  return <Result ev={ev} initial={initial} />;
}
