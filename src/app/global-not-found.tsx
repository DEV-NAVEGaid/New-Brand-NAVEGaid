import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import RootDocument, { rootMetadata } from "./_components/RootDocument";
import LayoutShell from "./[locale]/_components/LayoutShell";
import LocaleNotFound from "./[locale]/not-found";
import { sharedClientMessages } from "@/i18n/client-messages";

export const metadata: Metadata = rootMetadata;

// Unmatched URLs are answered 404 while routing, outside every layout. Render the full
// document and the branded page the same way, so it keeps the site header and footer,
// the visitor's language (from the proxy's locale header) and a real 404 status.
export default async function GlobalNotFound() {
  const locale = await getLocale();
  // Shared namespaces only, the same set the [locale] layout sends.
  const messages = sharedClientMessages(await getMessages());

  return (
    <RootDocument locale={locale}>
      <NextIntlClientProvider messages={messages}>
        <LayoutShell>
          <LocaleNotFound />
        </LayoutShell>
      </NextIntlClientProvider>
    </RootDocument>
  );
}
