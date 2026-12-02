/** One price format everywhere: "$79" in English, "79 $" in German. */
export function formatThemePrice(price: number, locale: string) {
  return new Intl.NumberFormat(locale === "de" ? "de-DE" : "en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(price);
}
