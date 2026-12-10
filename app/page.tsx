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

/**
 * How long the first render waits for the pick. A warm cache answers at once; a cold one can take
 * several seconds, so the page is sent without it, the browser asks /api/pick, and the computation
 * that was started here keeps going and fills the cache for that request.
 */
const INITIAL_PICK_WAIT_MS = 1_500;

async function initialPick(): Promise<PickResponse | null> {
  const pick = buildPickResponse().catch((error) => {
    console.error("initial pick failed", error);
    return null;
  });
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), INITIAL_PICK_WAIT_MS));
  return Promise.race([pick, timeout]);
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
