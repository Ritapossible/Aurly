import type { Metadata } from "next";
import { AppHeader } from "@/components/AppHeader";
import { AppScreen } from "@/components/AppScreen";
import { ShopProvider } from "@/components/ShopContext";
import { initialPick } from "@/lib/initial-pick";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "App",
  description: "Buy and sell real, allocated gold on Solana from your own wallet.",
};

export default async function AppPage() {
  const initial = await initialPick();
  return (
    <ShopProvider initial={initial}>
      <AppHeader />
      <main className="app-main">
        <AppScreen />
      </main>
    </ShopProvider>
  );
}
