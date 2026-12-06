import { Hero } from "@/components/hero/Hero";
import { ClosingBand, EvidenceTeaser, HowItWorks, ProofStats } from "@/components/landing/sections";
import { Footer, Nav } from "@/components/site/chrome";

export default function Home() {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <div className="rails">
        <Nav />
        <main id="main">
          <Hero />
          <ProofStats />
          <HowItWorks />
          <EvidenceTeaser />
          <ClosingBand />
        </main>
      </div>
      <Footer />
    </div>
  );
}
