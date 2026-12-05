import type { Metadata, Viewport } from "next";
import { Libre_Franklin, Red_Hat_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const franklin = Libre_Franklin({ subsets: ["latin"], variable: "--font-franklin", display: "swap" });
const mono = Red_Hat_Mono({ subsets: ["latin"], variable: "--font-redhatmono", display: "swap" });

export const metadata: Metadata = {
  title: "Second Look: check your Prince George's County assessment",
  description:
    "Enter an address. See the state's value next to an independent estimate and real nearby sales, the official appeal route and its deadline, and test a fact the record may have wrong.",
};
export const viewport: Viewport = { themeColor: "#fbfcfa", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${franklin.variable} ${mono.variable}`}>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <header className="masthead">
          <div className="wrap">
            <Link href="/" className="wordmark">
              Second Look <small>Prince George&rsquo;s County, MD</small>
            </Link>
            <nav className="nav" aria-label="Main">
              <Link href="/">Check a home</Link>
              <Link href="/county">County</Link>
              <Link href="/method">How it works</Link>
            </nav>
          </div>
        </header>
        <main id="main">{children}</main>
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
