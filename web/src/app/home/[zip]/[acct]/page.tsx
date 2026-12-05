import type { Metadata } from "next";
import Link from "next/link";
import AddressSearch from "@/components/AddressSearch";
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
    return (
      <div className="wrap" style={{ paddingTop: 32 }}>
        <h1 style={{ fontSize: "2rem" }}>We couldn&rsquo;t find that home</h1>
        <p style={{ marginTop: 12 }}>{r && !r.ok ? r.message : "That link doesn't contain a valid SDAT account number."} Search by address instead.</p>
        <AddressSearch />
        <p style={{ marginTop: 24 }}>
          <Link href="/">Back to the start</Link>
        </p>
      </div>
    );
  }
  const { ok: _ok, ...ev } = r;
  void _ok;
  return <Result ev={ev} initial={initial} />;
}
