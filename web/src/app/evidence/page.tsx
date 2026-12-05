import type { Metadata } from "next";
import { EvidenceView } from "@/components/evidence/EvidenceView";
import { PageShell, PageTitle } from "@/components/site/chrome";

export const metadata: Metadata = {
  title: "Evidence",
  description: "How Second Look was tested: SDAT's totals reproduced, an out-of-sample backtest against the state's values, flag precision, interval coverage, an IAAO ratio study and a neighbourhood equity check.",
};

export default function Page() {
  return (
    <PageShell current="/evidence">
      <PageTitle
        eyebrow="Evidence"
        title="Every claim, tested on sales the model never saw"
        lede="Judge us the way you'd judge an assessor. Each figure says what it shows and how we checked it, and the weak spots are stated as plainly as the strong ones."
      />
      <EvidenceView />
    </PageShell>
  );
}
