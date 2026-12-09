import { Faq } from "@/components/Faq";
import { Features } from "@/components/Features";
import { Goals } from "@/components/Goals";
import { Footer } from "@/components/Footer";
import { GradientBar } from "@/components/GradientBar";
import { Hero } from "@/components/Hero";
import { LiveTicker } from "@/components/LiveTicker";
import { Marquee } from "@/components/Marquee";
import { Principles } from "@/components/Principles";
import { ShopProvider } from "@/components/ShopContext";
import { SiteHeader } from "@/components/SiteHeader";
import { WhichGold } from "@/components/WhichGold";
import { buildPickResponse } from "@/lib/pick-response";
import type { PickResponse } from "@/lib/api";

export const dynamic = "force-dynamic";

async function initialPick(): Promise<PickResponse | null> {
  try {
    return await buildPickResponse();
  } catch (error) {
    console.error("initial pick failed", error);
    return null;
  }
}

export default async function Home() {
  const initial = await initialPick();
  return (
    <ShopProvider initial={initial}>
      <LiveTicker />
      <SiteHeader />
      <main className="main">
        <Hero />
        <Marquee />
        <div className="container">
          <GradientBar />
          <Goals />
          <GradientBar />
          <Features />
          <GradientBar />
          <WhichGold />
          <Faq />
          <Principles />
        </div>
      </main>
      <Footer />
    </ShopProvider>
  );
}
