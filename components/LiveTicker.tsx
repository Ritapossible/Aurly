"use client";

import { Ticker } from "./Ticker";
import { useShop } from "./ShopContext";

/** The ticker, kept current by the shop's minute-by-minute refresh. */
export function LiveTicker() {
  const { data } = useShop();
  return (
    <Ticker
      usdPerTroyOunce={data?.pick.reference.usdPerTroyOunce ?? null}
      usdPerGram={data?.pick.reference.usdPerGram ?? null}
      checkedAt={data?.checkedAt ?? null}
      stale={data?.stale ?? false}
    />
  );
}
