import type { Rates } from "./convert";

const ECB_DAILY = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";

/** Reads our three currencies from the ECB's daily reference file; throws if one is missing. */
export function parseEcbRates(xml: string): Rates {
  const rate = (currency: keyof Rates) => {
    const value = Number(xml.match(new RegExp(`currency=['"]${currency}['"]\\s+rate=['"]([\\d.]+)['"]`))?.[1]);
    if (!(value > 0)) throw new Error(`ECB file has no ${currency} rate`);
    return value;
  };
  return { USD: rate("USD"), GBP: rate("GBP"), CHF: rate("CHF") };
}

export async function fetchEcbRates(): Promise<Rates> {
  const response = await fetch(ECB_DAILY, { signal: AbortSignal.timeout(8000), cache: "no-store" });
  if (!response.ok) throw new Error(`ECB answered ${response.status}`);
  return parseEcbRates(await response.text());
}
