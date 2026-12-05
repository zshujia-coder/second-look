import type { Metadata } from "next";
import { MethodView } from "@/components/method/MethodView";
import { PageShell, PageTitle } from "@/components/site/chrome";

export const metadata: Metadata = { title: "Method & limits", description: "Sources, pipeline, tests, limitations and privacy choices behind Second Look." };

export default function Page() {
  return (
    <PageShell current="/method">
      <PageTitle eyebrow="Method" title="How Second Look works, and where it stops" lede="The limits come first. Then the sources, the build, the tests, how we read the homestead codes, which appeal route applies, and what we chose not to collect." />
      <MethodView />
    </PageShell>
  );
}
