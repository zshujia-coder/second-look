import type { Metadata, Viewport } from "next";
import { Albert_Sans, Red_Hat_Mono } from "next/font/google";
import Link from "next/link";
import Nav from "@/components/Nav";
import { GuideLayer } from "@/components/guide/Guide";
import "./globals.css";

const albert = Albert_Sans({ subsets: ["latin"], variable: "--font-albert", display: "swap" });
const mono = Red_Hat_Mono({ subsets: ["latin"], variable: "--font-redhatmono", display: "swap" });

export const metadata: Metadata = {
  title: "Second Look: check your Prince George's County assessment",
  description:
    "Enter an address. See the state's value next to an independent estimate and real nearby sales, the official appeal route and its deadline, and test a fact the record may have wrong.",
};
export const viewport: Viewport = { themeColor: "#060716", colorScheme: "dark", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${albert.variable} ${mono.variable}`}>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <header className="masthead">
          <div className="wrap">
            <Link href="/" className="wordmark">
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <circle cx="10" cy="10" r="8.5" />
                <circle cx="10" cy="10" r="3.2" />
              </svg>
              Second Look <small>Prince George&rsquo;s County, MD</small>
            </Link>
            <Nav />
            <span className="mast-data ink">SDAT data, Dec 5, 2026</span>
          </div>
        </header>
        <main id="main">{children}</main>
        <GuideLayer />
        <footer className="footer">
          <div className="wrap">
            <p>
              Second Look is not an appraisal and not legal or tax advice. It is not affiliated with the State of Maryland or Prince George&rsquo;s County.
              It stores nothing you type: there are no accounts and no saved searches.
            </p>
            <p>
              Data: SDAT Real Property open data (Maryland Open Data w3eb-4mzd, public domain), pulled December 5, 2026. Appeal rules quoted from SDAT&rsquo;s
              own pages. <Link href="/method">Method, sources and limits</Link>.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
