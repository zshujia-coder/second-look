import type { Metadata } from "next";
import { ZipMap } from "@/components/map/ZipMap";
import { PageShell, PageTitle } from "@/components/site/chrome";

export const metadata: Metadata = { title: "County map", description: "Prince George's County zip codes by median assessment ratio, share flagged, and homestead gap." };

export default function Page() {
  return (
    <PageShell current="/map">
      <PageTitle eyebrow="County map" title="How assessments compare, zip by zip" lede="Every zip code in Prince George's County, coloured by how the state's values compare with our estimates. Hover for figures; click a zip to zoom in." />
      <ZipMap />
    </PageShell>
  );
}
