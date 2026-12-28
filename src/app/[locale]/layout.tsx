import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { sharedClientMessages } from "@/i18n/client-messages";
import RootDocument, { rootMetadata } from "../_components/RootDocument";
import LayoutShell from "./_components/LayoutShell";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;

  return {
    ...rootMetadata,
    alternates: {
      canonical: `/${locale}`,
      languages: {
        en: "/en",
        de: "/de",
        "x-default": "/en",
      },
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  // Ensure that the incoming `locale` is valid
  if (!(routing.locales as readonly string[]).includes(locale)) {
    notFound();
  }

  // The browser gets the shared namespaces only; the blog and the policy pages add their own
  // (two thirds of the file) through RouteMessages in their layouts.
  const messages = sharedClientMessages(await getMessages());

  return (
    <RootDocument locale={locale}>
      <NextIntlClientProvider messages={messages}>
        <LayoutShell>{children}</LayoutShell>
      </NextIntlClientProvider>
    </RootDocument>
  );
}
