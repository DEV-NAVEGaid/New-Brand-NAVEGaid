import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import * as rootParams from "next/root-params";
import { routing } from "./routing-config";

export default getRequestConfig(async (params) => {
  // Pages under [locale] read the segment through root params, which keeps them prerenderable.
  // The global 404 has no [locale] segment: it falls back to the proxy's locale header.
  // params.requestLocale is a getter that reads request headers, so it is only touched
  // in that fallback (destructuring it would make every page dynamic).
  const requested = params.locale ?? (await rootParams.locale()) ?? (await params.requestLocale);
  const resolved = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;

  return {
    locale: resolved,
    messages: (await import(`../../messages/${resolved}.json`)).default,
  };
});
