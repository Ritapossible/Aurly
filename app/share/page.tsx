/** /share?g=1.6&of=4&item=ring — a saver's shared progress, with its card as the link preview. */
import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { SiteHeader } from "@/components/SiteHeader";
import { cardProgress, formatGrams, itemLabel, parseShareCard, shareQuery } from "@/lib/goals";
import { formatPercent } from "@/lib/pick/copy";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

async function cardFrom(searchParams: Props["searchParams"]) {
  const raw = await searchParams;
  const get = (name: string) => {
    const v = raw[name];
    return typeof v === "string" ? v : null;
  };
  return parseShareCard({ get });
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const card = await cardFrom(searchParams);
  if (!card) return { title: "Saving in real gold", robots: { index: false } };
  const what = itemLabel(card.item, card.goal);
  const title = `${formatGrams(Math.min(card.grams, card.goal))} of ${formatGrams(card.goal)}: saving for ${what.toLowerCase()}`;
  const image = `/share/card?${shareQuery(card)}`;
  return {
    title,
    description: "Saving in real gold on Solana, a few dollars at a time, with Aurly.",
    robots: { index: false },
    openGraph: { title, images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, images: [image] },
  };
}

export default async function SharePage({ searchParams }: Props) {
  const card = await cardFrom(searchParams);
  const what = card ? itemLabel(card.item, card.goal).toLowerCase() : null;
  return (
    <>
      <SiteHeader />
      <main className="main">
        <section className="status-page container">
          <p className="eyebrow">Saving in real gold</p>
          {card && what ? (
            <>
              <h1 className="status-title">
                {formatPercent(cardProgress(card))} of the way to{" "}
                {what}.
              </h1>
              <img
                className="share-card"
                src={`/share/card?${shareQuery(card)}`}
                width={1200}
                height={630}
                alt={`${formatGrams(Math.min(card.grams, card.goal))} of ${formatGrams(card.goal)} saved toward ${what}`}
              />
            </>
          ) : (
            <h1 className="status-title">Save toward something gold.</h1>
          )}
          <p className="status-text">
            Aurly buys real, allocated gold on Solana a few dollars at a time, after checking every token that calls itself
            gold. You keep it in your own wallet.
          </p>
          <div className="status-actions">
            <Link className="button button-white" href="/#goals">
              Start your own goal
            </Link>
            <Link className="button button-outline" href="/app?demo=1">
              See an example
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
