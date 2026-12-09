import { Shop } from "@/components/Shop";
import { WalletButton } from "@/components/WalletButton";
import { Footer } from "@/components/Footer";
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
    <main className="page">
      <header className="topbar">
        <WalletButton />
      </header>
      <Shop initial={initial} />
      <Footer />
    </main>
  );
}
