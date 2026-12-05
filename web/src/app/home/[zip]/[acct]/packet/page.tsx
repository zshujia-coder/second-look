import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PacketView } from "@/components/result/PacketView";

export const metadata: Metadata = { title: "Evidence packet", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ zip: string; acct: string }> }) {
  const { zip, acct } = await params;
  if (!/^\d{5}$/.test(zip) || !/^\d{6,14}$/.test(acct)) notFound();
  return <PacketView zip={zip} acct={acct} />;
}
