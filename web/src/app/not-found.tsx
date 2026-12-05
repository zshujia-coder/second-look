import type { Metadata } from "next";
import Link from "next/link";
import AddressSearch from "@/components/AddressSearch";

export const metadata: Metadata = { title: "Not found: Second Look" };

export default function NotFound() {
  return (
    <div className="wrap lost">
      <h1>We couldn&rsquo;t find that home</h1>
      <p className="lede" style={{ marginTop: 12, marginBottom: 32, maxWidth: "60ch" }}>
        The link doesn&rsquo;t match a Prince George&rsquo;s County parcel in Second Look&rsquo;s data. Search by address instead.
      </p>
      <AddressSearch />
      <p style={{ marginTop: 24 }}>
        <Link href="/">Back to the start</Link>
      </p>
    </div>
  );
}
