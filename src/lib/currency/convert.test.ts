import { describe, expect, it } from "vitest";
import { convertPrices, formatEuro } from "./convert";
import { parseEcbRates } from "./rates";

const rates = { USD: 1.1361, GBP: 0.87, CHF: 0.93 };

describe("prices in other currencies", () => {
  it("writes euros the local way", () => {
    expect(formatEuro(1250, "en")).toBe("€1,250");
    expect(formatEuro(1250, "de")).toBe("1.250\u00a0€");
  });

  it("shows whole, approximate amounts", () => {
    expect(convertPrices("€235", "USD", rates, "en")).toBe("≈ $267");
    expect(convertPrices("235 €", "USD", rates, "de")).toBe("≈ 267\u00a0$");
    expect(convertPrices("€1,000", "GBP", rates, "en")).toBe("≈ £870");
    expect(convertPrices("€100", "CHF", rates, "en")).toBe("≈ CHF\u00a093");
  });

  it("converts every price in a sentence and leaves the rest alone", () => {
    expect(convertPrices("From €235, extra pages €95. 300 projects.", "USD", rates, "en")).toBe(
      "From ≈ $267, extra pages ≈ $108. 300 projects.",
    );
    expect(convertPrices("Shops ab 235\u00a0€, je Seite 95 €. 300 Projekte.", "USD", rates, "de")).toBe(
      "Shops ab ≈ 267\u00a0$, je Seite ≈ 108\u00a0$. 300 Projekte.",
    );
  });

  it("converts both ends of a range", () => {
    const range = (locale: string) =>
      new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).formatRange(100, 200);
    expect(convertPrices(range("en"), "USD", rates, "en")).toMatch(/^≈ \$114\s?–\s?\$227$/);
    expect(convertPrices(range("de"), "USD", rates, "de")).toMatch(/^≈ 114\s?–\s?227\s\$$/);
    expect(convertPrices("€45–€190", "USD", rates, "en")).toBe("≈ $51–$216");
  });
});

describe("ECB rates", () => {
  const xml = (gbp: string) =>
    `<Cube time='2026-12-28'><Cube currency='USD' rate='1.1361'/><Cube currency='GBP' rate='${gbp}'/><Cube currency='CHF' rate='0.93'/></Cube>`;
  it("reads the published rates", () => expect(parseEcbRates(xml("0.87"))).toEqual(rates));
  it("refuses an incomplete file", () => {
    expect(() => parseEcbRates(xml("N/A"))).toThrow();
    expect(() => parseEcbRates("<html>down</html>")).toThrow();
  });
});
