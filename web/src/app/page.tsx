import Link from "next/link";
import AddressSearch from "@/components/AddressSearch";
import CountyField from "@/components/CountyField";

const EXAMPLES = [
  { href: "/home/20716/17070725689", addr: "17439 Mill Branch Pl, Bowie", what: "State value above our range" },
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

      <section className="parts-list" aria-label="What you get">
        <div>
          <h3>The state&rsquo;s value, checked</h3>
          <p>Next to our estimate and its 80% range, at the same valuation date.</p>
        </div>
        <div>
          <h3>Five real sales</h3>
          <p>Nearby, similar homes. Drop one or tighten the size match and see what&rsquo;s left.</p>
        </div>
        <div>
          <h3>Your route and date</h3>
          <p>Petition for Review, notice appeal, new-owner appeal or a record correction, quoted from SDAT.</p>
        </div>
        <div>
          <h3>A one-page brief</h3>
          <p>Print it or save it as a PDF to bring to the assessment office.</p>
        </div>
      </section>
    </div>
  );
}
