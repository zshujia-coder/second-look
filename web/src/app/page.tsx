import Link from "next/link";
import AddressSearch from "@/components/AddressSearch";
import CountyField from "@/components/CountyField";

const EXAMPLES = [
  { href: "/home/20715/17141671882", addr: "12404 Whitehall Dr, Bowie", what: "State value above our range" },
  { href: "/home/20740/17010004275", addr: "5010 Edgewood Rd, College Park", what: "Close call: test the sales" },
  { href: "/home/20706/17020093997", addr: "7113 Sunrise Dr, Lanham", what: "Reassessed this winter: notice route" },
];

export default function Home() {
  return (
    <div className="wrap">
      <section className="home-hero" aria-labelledby="h">
        <div>
          <h1 id="h">Is the state&rsquo;s value on your home too high?</h1>
          <p className="lede">
            Type your address. Second Look puts Maryland&rsquo;s assessment next to an independent estimate and the real sales around you, then tells you
            which official appeal applies and the date it&rsquo;s due.
          </p>
          <AddressSearch />
          <div className="examples">
            <span className="label">Or open a real Prince George&rsquo;s County home</span>
            {EXAMPLES.map((e) => (
              <Link key={e.href} href={e.href} className="example">
                <span className="ink">{e.addr}</span>
                <span>{e.what}</span>
              </Link>
            ))}
            <Link href="/demo" className="example-more">Two living-area demo cases, with synthetic worksheets</Link>
          </div>
        </div>
        <CountyField />
      </section>

      <section className="form-index" aria-labelledby="fi-h">
        <h2 id="fi-h">What a result page holds</h2>
        <ol>
          <li>
            <span className="letter" aria-hidden="true">A</span>
            <span>
              <b>The state&rsquo;s value, checked</b> against our estimate and its 80% range, both stated at the date the state valued the home.
            </span>
          </li>
          <li>
            <span className="letter" aria-hidden="true">B</span>
            <span>
              <b>Your official route and its date</b>: notice appeal, Petition for Review, new-owner appeal or a record correction, in SDAT&rsquo;s own words.
            </span>
          </li>
          <li>
            <span className="letter" aria-hidden="true">C</span>
            <span>
              <b>Up to five real nearby sales</b>, moved to the same date. Leave one out or tighten the size match and the median updates.
            </span>
          </li>
          <li>
            <span className="letter" aria-hidden="true">D</span>
            <span>
              <b>Test a fact</b>: re-run the model with your own living-area figure. The state&rsquo;s value never changes in a test.
            </span>
          </li>
          <li>
            <span className="letter" aria-hidden="true">E</span>
            <span>
              <b>What it could mean for your bill</b>, last and labeled as an estimate, with the published rate and what it leaves out.
            </span>
          </li>
          <li>
            <span className="letter" aria-hidden="true">F</span>
            <span>
              <b>A printable brief</b> with your deadline at the top, to bring to the assessment office.
            </span>
          </li>
        </ol>
      </section>
    </div>
  );
}
