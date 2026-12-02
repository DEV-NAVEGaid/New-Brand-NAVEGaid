import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import LayoutShell from "./[locale]/_components/LayoutShell";
import LocaleNotFound from "./[locale]/not-found";

// Unmatched URLs, and unknown slugs on routes with dynamicParams = false, are answered 404
// while routing, which renders this root not-found outside [locale]/layout. Wrap the branded
// page the same way so it keeps the site header and footer and a real 404 status.
export default async function NotFound() {
  const messages = await getMessages();

  return (
    <NextIntlClientProvider messages={messages}>
      <LayoutShell>
        <LocaleNotFound />
      </LayoutShell>
    </NextIntlClientProvider>
  );
}
