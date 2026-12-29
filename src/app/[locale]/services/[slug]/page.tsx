import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MoveRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import CTA from "@/components/layout/CTA";
import StoriesFaq from "@/app/[locale]/testimonials/_components/stories/StoriesFaq";
import { faqPageJsonLd } from "@/components/shared/FAQSection";
import type { FAQEntry } from "@/components/shared/FAQAccordion";
import { RelatedGuides } from "@/components/shared/RelatedGuides";
import { Link } from "@/i18n/routing";
import { ogImage } from "@/lib/constants";
import { SERVICES, SHOPIFY_PRICES } from "@/lib/data/services";
import { cn } from "@/lib/utils/cn";
import { enter } from "@/lib/utils/enter";
import CurrencySwitcher from "@/components/currency/CurrencySwitcher";
import { Price, PriceCopy } from "@/components/currency/Price";
import { formatEuro } from "@/lib/currency/convert";
import AiCheckForm from "./_components/AiCheckForm";

interface Item {
  title: string;
  body: string;
}
interface AddressRow {
  label: string;
  from: string;
  /** The start of the new address, which Shopify sets. */
  fixed: string;
  rest: string;
}
interface ProofItem {
  figure: string;
  text: string;
  link: string;
  href: string;
}
type PriceKey = keyof typeof SHOPIFY_PRICES;
type Params = { params: Promise<{ locale: string; slug: string }> };

const MIGRATION_PRICES: PriceKey[] = ["build", "page", "import", "app", "seo"];
const DEVELOPER_PRICES: PriceKey[] = ["build", "page", "import", "app", "integrations", "speed", "analytics", "seo"];

export const dynamicParams = false;
export const generateStaticParams = () => SERVICES.map(({ slug }) => ({ slug }));

const findService = (slug: string) => SERVICES.find((service) => service.slug === slug);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale, slug } = await params;
  const service = findService(slug);
  if (!service) return {};
  const t = await getTranslations({ locale, namespace: "ServicePages" });
  const title = t(`${service.key}.meta.title`);
  const description = t(`${service.key}.meta.description`);
  const path = `/services/${slug}`;

  return {
    title,
    description,
    keywords: t.raw(`${service.key}.meta.keywords`) as string[],
    openGraph: {
      url: `/${locale}${path}`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: `${title} - NAVEGaid`,
      description,
      type: "website",
      images: [ogImage(locale)],
    },
    alternates: {
      canonical: `/${locale}${path}`,
      languages: { en: `/en${path}`, de: `/de${path}`, "x-default": `/en${path}` },
    },
  };
}

const shell = "px-page-9";
const split = "grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20";
const h2 =
  "section-title text-balance tracking-[-1.2px] text-titleInk md:tracking-[-2px]";
const h3 = "font-geist text-[20px] font-normal leading-snug tracking-[-0.4px] text-titleInk";
const desc = "section-desc max-w-[38rem] font-geist text-black/60";
const body = "max-w-[62ch] font-geist text-base leading-relaxed text-black/60";
const sheet = "enter-up overflow-hidden rounded-xs border border-black/10 bg-white shadow-[0_24px_48px_-28px_rgba(23,23,25,0.25)]";
const sheetTitle = "m-0 px-5 pt-5 pb-4 font-outfit text-[20px] font-normal tracking-[-0.4px] text-titleInk md:px-7 md:pt-6";
const sheetNote = "m-0 border-t border-black/10 px-5 py-4 font-geist text-sm leading-relaxed text-black/60 md:px-7";
const primaryLink =
  "inline-flex min-h-12 items-center justify-center rounded-xs bg-bgDark px-6 text-center font-geist text-base text-white transition-colors duration-200 hover:bg-[#134e4a] focus-visible:outline-2 focus-visible:outline-offset-2";

export default async function ServicePage({ params }: Params) {
  const { locale, slug } = await params;
  const service = findService(slug);
  if (!service) notFound();
  const { key, guides } = service;

  const t = await getTranslations({ locale, namespace: "ServicePages" });
  const url = `https://www.navegaid.com/${locale}/services/${slug}`;
  const bookHref = `/booking?source=service-${slug}&type=${key === "migration" ? "migration" : "cta"}`;
  const parts = t.raw(`${key}.parts.items`) as Item[];
  const steps = t.raw(`${key}.steps.items`) as Item[];
  const faq = t.raw(`${key}.faq`) as FAQEntry[];
  const proof = t.raw("shared.proof.items") as ProofItem[];

  // "€45–€190" / "45–190 €"; the store itself has no upper limit, so it reads "from".
  const eur = (amount: number) => formatEuro(amount, locale);
  const price = (name: PriceKey) => {
    const [low, high] = SHOPIFY_PRICES[name] as [number, number?];
    if (name === "build") return t("shared.prices.from", { price: eur(low) });
    return high ? `${locale === "de" ? low : eur(low)}–${eur(high)}` : eur(low);
  };
  const priceRows = (names: PriceKey[]) => (
    <dl className="m-0">
      {names.map((name) => (
        <div
          key={name}
          className="flex items-baseline justify-between gap-6 border-t border-black/10 px-5 py-3.5 md:px-7"
        >
          <dt className="font-geist text-[15px] text-black/60 md:text-base">{t(`shared.prices.${name}`)}</dt>
          <dd className="m-0 whitespace-nowrap font-geist text-xl font-normal tracking-[-0.4px] text-titleInk tabular-nums md:text-2xl">
            <Price>{price(name)}</Price>
          </dd>
        </div>
      ))}
    </dl>
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: t("shared.home"), item: `https://www.navegaid.com/${locale}` },
          { "@type": "ListItem", position: 2, name: t(`${key}.meta.breadcrumb`), item: url },
        ],
      },
      {
        "@type": "Service",
        name: t(`${key}.meta.breadcrumb`),
        description: t(`${key}.meta.description`),
        url,
        provider: { "@id": "https://www.navegaid.com/#organization" },
        offers:
          key === "aiReadiness"
            ? { "@type": "Offer", price: 0, priceCurrency: "EUR", url }
            : {
                "@type": "Offer",
                url,
                priceSpecification: {
                  "@type": "PriceSpecification",
                  minPrice: SHOPIFY_PRICES.build[0],
                  priceCurrency: "EUR",
                },
              },
      },
      faqPageJsonLd(faq),
    ],
  };

  return (
    <main className="overflow-x-clip bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* The promise on the left; on the right the thing it is about: addresses, prices or the form. */}
      <section className="bg-white pt-28 pb-16 md:pt-40 md:pb-24">
        <div className={cn(shell, "grid items-center gap-12 lg:grid-cols-2 lg:gap-16")}>
          <div className="flex flex-col items-start gap-6">
            <p
              className="enter-up flex items-center gap-2 font-geist text-[11px] font-medium uppercase tracking-[1.2px] text-[#35333a]/75"
              style={enter(0)}
            >
              <span className="text-accentBlue">+</span>
              {t(`${key}.meta.breadcrumb`)}
            </p>
            <h1
              className="enter-up text-balance font-outfit text-[40px] font-normal leading-[1.02] tracking-[-1.6px] text-titleInk md:text-[64px] md:tracking-[-2.6px] xl:text-[72px] xl:tracking-[-2.9px]"
              style={enter(0)}
            >
              {t(`${key}.title`)}
            </h1>
            <p
              className="enter-up section-desc max-w-[38rem] font-geist text-black/60"
              style={enter(80)}
            >
              {t(`${key}.lede`)}
            </p>
            {key !== "aiReadiness" && (
              <div className="enter-up flex flex-wrap items-center gap-x-7 gap-y-3" style={enter(160)}>
                <Link href={bookHref} className={cn(primaryLink, "focus-visible:outline-accentBlue")}>
                  {t("shared.book")}
                </Link>
                <Link
                  href="/pricing"
                  data-no-cascade
                  className="inline-flex min-h-11 items-center font-geist text-base text-titleInk underline decoration-titleInk/30 underline-offset-4 transition-colors duration-200 hover:decoration-titleInk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accentBlue"
                >
                  {t("shared.calculate")}
                </Link>
              </div>
            )}
          </div>

          {key === "migration" && (
            <div className={sheet} style={enter(120, { y: "24px" })}>
              <h2 className={sheetTitle}>{t("migration.sheet.title")}</h2>
              <ul className="m-0 list-none p-0">
                {(t.raw("migration.sheet.rows") as AddressRow[]).map((row, i) => (
                  <li key={row.label} className="border-t border-black/10 px-5 py-4 md:px-7">
                    <span className="block font-geist text-sm text-black/55">{row.label}</span>
                    <span className="mt-1.5 grid items-baseline gap-x-4 gap-y-1 font-geist text-[15px] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
                      <span className="break-words text-black/55">
                        <span className="sr-only">{t("migration.sheet.old")}: </span>
                        {row.from}
                      </span>
                      <span className="enter-up flex min-w-0 items-baseline gap-2" style={enter(420 + i * 140, { x: "-12px", y: "0px" })}>
                        <MoveRight aria-hidden className="size-4 shrink-0 self-center text-black/55" />
                        <span className="min-w-0 break-words font-medium text-titleInk">
                          <span className="sr-only">{t("migration.sheet.new")}: </span>
                          <mark className="rounded-sm bg-accentBlue/15 px-0.5 text-inherit">{row.fixed}</mark>
                          {row.rest}
                        </span>
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className={sheetNote}>{t("migration.sheet.note")}</p>
            </div>
          )}

          {key === "developers" && (
            <div className={sheet} style={enter(120, { y: "24px" })}>
              <h2 className={sheetTitle}>{t("developers.sheet.title")}</h2>
              {priceRows(DEVELOPER_PRICES)}
              <p className={sheetNote}>{t("developers.sheet.note")}</p>
              <CurrencySwitcher className="border-t border-black/10 px-5 py-4 md:px-7" />
            </div>
          )}

          {key === "aiReadiness" && (
            <div className={cn(sheet, "p-5 md:p-8")} style={enter(120, { y: "24px" })}>
              <h2 className="m-0 font-outfit text-[20px] font-normal tracking-[-0.4px] text-titleInk">{t("aiReadiness.form.title")}</h2>
              <AiCheckForm labels={t.raw("aiReadiness.form")} />
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="parts-title" className="bg-white py-20 md:py-28">
        <div className={cn(shell, split)}>
          <div className="flex flex-col gap-5 lg:sticky lg:top-28 lg:self-start">
            <h2 id="parts-title" className={h2}>
              {t(`${key}.parts.title`)}
            </h2>
            <p className={desc}>{t(`${key}.parts.intro`)}</p>
          </div>
          <dl className="m-0">
            {parts.map((item) => (
              <div key={item.title} className="border-t border-black/10 py-6 first:border-t-0 first:pt-0 md:py-7">
                <dt className={h3}>{item.title}</dt>
                <dd className={cn(body, "m-0 mt-2")}><PriceCopy>{item.body}</PriceCopy></dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {key === "developers" && (
        <section aria-labelledby="fit-title" className="bg-white pb-20 md:pb-28">
          <div className={shell}>
            <h2 id="fit-title" className={h2}>
              {t("developers.fit.title")}
            </h2>
            <dl className="m-0 mt-8 grid gap-x-10 gap-y-8 md:mt-12 md:grid-cols-3">
              {(t.raw("developers.fit.items") as Item[]).map((item) => (
                <div key={item.title} className="border-t border-black/10 pt-5">
                  <dt className={h3}>{item.title}</dt>
                  <dd className={cn(body, "m-0 mt-2")}>{item.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      )}

      <section aria-labelledby="steps-title" className="bg-white py-20 md:py-28">
        <div className={shell}>
          <h2 id="steps-title" className={h2}>
            {t(`${key}.steps.title`)}
          </h2>
          {key === "migration" && <p className={cn(desc, "mt-5")}>{t("migration.steps.intro")}</p>}
          <ol
            className={cn(
              "m-0 mt-10 grid list-none gap-x-8 gap-y-10 p-0 sm:grid-cols-2 md:mt-14",
              steps.length === 5 ? "lg:grid-cols-5" : "lg:grid-cols-4",
            )}
          >
            {steps.map((step, i) => (
              <li key={step.title}>
                <span aria-hidden className="block font-geist text-5xl font-normal leading-none tracking-[-0.04em] text-accentBlue tabular-nums">
                  {i + 1}
                </span>
                <h3 className="mt-4 font-outfit text-[20px] font-normal leading-snug tracking-[-0.4px] text-titleInk">{step.title}</h3>
                <p className="mt-2 max-w-[44ch] font-geist text-[15px] leading-relaxed text-black/60">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {key === "migration" && (
        <section aria-labelledby="price-title" className="bg-white py-20 md:py-28">
          <div className={cn(shell, split, "items-center")}>
            <div className="flex flex-col items-start gap-5">
              <h2 id="price-title" className={h2}>
                {t("migration.price.title")}
              </h2>
              <p className={desc}>{t("migration.price.intro")}</p>
              <Link href="/pricing" className={cn(primaryLink, "mt-2 focus-visible:outline-accentBlue")}>
                {t("shared.calculate")}
              </Link>
              <CurrencySwitcher />
            </div>
            <div className="overflow-hidden rounded-xs border border-black/10 [&_dl>div:first-child]:border-t-0">
              {priceRows(MIGRATION_PRICES)}
            </div>
          </div>
        </section>
      )}

      <section aria-labelledby="proof-title" className="bg-white py-20 md:py-28">
        <div className={shell}>
          <h2 id="proof-title" className={cn(h2, "max-w-[24ch]")}>
            {t("shared.proof.title")}
          </h2>
          <ul className="m-0 mt-10 grid list-none gap-10 p-0 md:mt-14 md:grid-cols-2 md:gap-16">
            {proof.map((item) => (
              <li key={item.href} className="flex flex-col items-start gap-4">
                <span className="font-geist text-6xl font-normal leading-none tracking-[-0.04em] text-titleInk tabular-nums md:text-7xl">
                  {item.figure}
                </span>
                <p className="m-0 max-w-[44ch] section-desc font-geist text-black/60">{item.text}</p>
                <Link
                  href={item.href}
                  data-no-cascade
                  className="inline-flex min-h-11 items-center font-geist text-base text-titleInk underline decoration-titleInk/30 underline-offset-4 transition-colors duration-200 hover:decoration-titleInk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accentBlue"
                >
                  {item.link}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <StoriesFaq
        title={t("shared.faqTitle")}
        items={faq.map(({ question, answer }) => ({ q: question, a: answer }))}
        idPrefix="service-faq"
        className="bg-white py-20 sm:py-24"
      />
      <RelatedGuides slugs={[...guides]} />
      <CTA />
    </main>
  );
}
