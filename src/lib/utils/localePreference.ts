/** The language the visitor picked with the EN/DE switch. Overrides the country. */
export const LOCALE_COOKIE = "navegaid_locale";

const GERMAN_COUNTRIES = ["DE", "AT", "CH", "LI"];

export const isGermanCountry = (country: string | null | undefined) =>
  GERMAN_COUNTRIES.includes(country?.toUpperCase() ?? "");

/** Where an address without a language goes: the remembered choice, then the country, then English. */
export function preferredLocale(choice: string | undefined, country: string | null | undefined): "en" | "de" {
  if (choice === "en" || choice === "de") return choice;
  return isGermanCountry(country) ? "de" : "en";
}

export function rememberLocale(locale: "en" | "de") {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
}

export const hasRememberedLocale = () => document.cookie.split("; ").some((c) => c.startsWith(`${LOCALE_COOKIE}=`));
