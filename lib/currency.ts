/**
 * Local currencies. Rates come from CoinGecko's `/exchange_rates` (server: lib/fx.ts) as units
 * of each currency per US dollar. Safe on client and server.
 */

export interface Currency {
  code: string;
  name: string;
}

/** The currencies offered in the picker, in the order shown. All are in CoinGecko's exchange rates. */
export const CURRENCIES: Currency[] = [
  { code: "USD", name: "US dollar" },
  { code: "NGN", name: "Nigerian naira" },
  { code: "GHS", name: "Ghanaian cedi" },
  { code: "KES", name: "Kenyan shilling" },
  { code: "ZAR", name: "South African rand" },
  { code: "EGP", name: "Egyptian pound" },
  { code: "XOF", name: "West African franc" },
  { code: "INR", name: "Indian rupee" },
  { code: "PKR", name: "Pakistani rupee" },
  { code: "BDT", name: "Bangladeshi taka" },
  { code: "PHP", name: "Philippine peso" },
  { code: "IDR", name: "Indonesian rupiah" },
  { code: "VND", name: "Vietnamese dong" },
  { code: "TRY", name: "Turkish lira" },
  { code: "BRL", name: "Brazilian real" },
  { code: "MXN", name: "Mexican peso" },
  { code: "ARS", name: "Argentine peso" },
  { code: "EUR", name: "Euro" },
  { code: "GBP", name: "British pound" },
];

const CODES = new Set(CURRENCIES.map((c) => c.code));

export function isCurrency(code: unknown): code is string {
  return typeof code === "string" && CODES.has(code);
}

/** Country (from a locale such as "en-NG") to currency, for the countries above. */
const REGION_CURRENCY: Record<string, string> = {
  NG: "NGN", GH: "GHS", KE: "KES", ZA: "ZAR", EG: "EGP",
  SN: "XOF", CI: "XOF", BJ: "XOF", BF: "XOF", ML: "XOF", NE: "XOF", TG: "XOF", GW: "XOF",
  IN: "INR", PK: "PKR", BD: "BDT", PH: "PHP", ID: "IDR", VN: "VND", TR: "TRY",
  BR: "BRL", MX: "MXN", AR: "ARS", GB: "GBP",
  DE: "EUR", FR: "EUR", ES: "EUR", IT: "EUR", NL: "EUR", PT: "EUR", IE: "EUR", BE: "EUR", AT: "EUR", FI: "EUR", GR: "EUR",
};

/** The currency for a list of browser locales, or USD. */
export function currencyForLocales(locales: readonly string[]): string {
  for (const locale of locales) {
    const region = locale.split(/[-_]/)[1]?.toUpperCase();
    if (region && REGION_CURRENCY[region]) return REGION_CURRENCY[region];
  }
  return "USD";
}

/**
 * A US-dollar amount in the chosen currency. Large local amounts drop the decimals
 * (₦13,650, not ₦13,650.27); dollars keep cents below $100.
 */
export function formatMoney(usd: number, code: string, ratePerUsd: number): string {
  const value = usd * ratePerUsd;
  const cents = code === "USD" ? Math.abs(value) < 100 : Math.abs(value) < 10;
  try {
    return value.toLocaleString("en-US", {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: cents ? 2 : 0,
      maximumFractionDigits: cents ? 2 : 0,
    });
  } catch {
    return `${code} ${Math.round(value).toLocaleString("en-US")}`;
  }
}

export interface FxResponse {
  /** Units of each currency per US dollar. Always includes USD = 1. */
  rates: Record<string, number>;
  /** When CoinGecko's rates were fetched (ISO). */
  fetchedAt: string;
  attribution: string;
}
