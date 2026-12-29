/** Our prices are set, quoted and invoiced in euros. The other currencies are a guide only. */
export const CURRENCIES = ["EUR", "USD", "GBP", "CHF"] as const;
export type Currency = (typeof CURRENCIES)[number];
/** Units of each currency for one euro. */
export type Rates = Record<Exclude<Currency, "EUR">, number>;

export const isCurrency = (value: unknown): value is Currency => CURRENCIES.includes(value as Currency);

/** "€1,250" / "1.250 €" (no-break space). */
export function formatEuro(amount: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(amount);
}

// Euro amounts the way formatEuro and the copy write them, single or as a range.
const EURO = {
  en: /€(\d+(?:,\d{3})*)(?:(\s?–\s?)€(\d+(?:,\d{3})*))?/g,
  de: /(\d+(?:\.\d{3})*)(?:(\s?–\s?)(\d+(?:\.\d{3})*))?[ \u00a0\u202f]€/g,
};

/** Rewrites every euro price in a text as a whole, approximate price in another currency. */
export function convertPrices(text: string, currency: Exclude<Currency, "EUR">, rates: Rates, locale: string): string {
  const german = locale === "de";
  const money = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: 0,
  });
  const convert = (amount: string) => Math.round(Number(amount.replace(/[.,]/g, "")) * rates[currency]);
  return text.replace(german ? EURO.de : EURO.en, (_, low: string, dash?: string, high?: string) => {
    if (!dash || !high) return `≈ ${money.format(convert(low))}`;
    const from = german ? new Intl.NumberFormat(locale).format(convert(low)) : money.format(convert(low));
    return `≈ ${from}${dash}${money.format(convert(high))}`;
  });
}
