"use client";

import { CURRENCIES } from "@/lib/currency";
import { Ticker } from "./Ticker";
import { useShop } from "./ShopContext";

/** The ticker, kept current by the shop's minute-by-minute refresh, with the currency picker. */
export function LiveTicker() {
  const { data, currency, setCurrency, money, fxReady } = useShop();
  const usdPerGram = data?.pick.reference.usdPerGram ?? null;
  return (
    <Ticker
      usdPerTroyOunce={data?.pick.reference.usdPerTroyOunce ?? null}
      usdPerGram={usdPerGram}
      checkedAt={data?.checkedAt ?? null}
      stale={data?.stale ?? false}
      localGram={usdPerGram !== null && currency !== "USD" ? money(usdPerGram) : null}
      extra={
        <label className="currency-picker">
          <span className="sr-only">Show prices in</span>
          <select value={currency} onChange={(e) => setCurrency(e.target.value)} disabled={!fxReady}>
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} · {c.name}
              </option>
            ))}
          </select>
        </label>
      }
    />
  );
}
