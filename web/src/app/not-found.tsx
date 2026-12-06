import type { Metadata } from "next";
import Link from "next/link";
import AddressSearch from "@/components/AddressSearch";
import CountyMark from "@/components/CountyMark";

export const metadata: Metadata = { title: "Not found: Second Look" };

export default function NotFound() {
  return (
    <div className="wrap lost">
      <div>
        <p className="lost-code ink" aria-hidden="true">
          404
        </p>
        <h1>That address isn&rsquo;t on our map</h1>
        <p className="lede">
          The link doesn&rsquo;t match a Prince George&rsquo;s County parcel or page in Second Look. Search by address instead, or start from one of these.
        </p>
        <AddressSearch />
        <nav className="lost-links" aria-label="Places to start">
          <Link href="/">Check my home</Link>
          <Link href="/appeal">How to appeal</Link>
          <Link href="/county">My county</Link>
          <Link href="/about">About</Link>
        </nav>
      </div>
      <CountyMark className="lost-map" />
    </div>
  );
}
