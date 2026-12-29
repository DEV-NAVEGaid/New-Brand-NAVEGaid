import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, ArrowUp } from "lucide-react";
import { Link } from "@/i18n/routing";
import { Price } from "@/components/currency/Price";
import { ADDON_OPTIONS, CALCULATOR_CONFIG, WIX_TIERS } from "@/lib/data/pricing-wizard";
import { Eyebrow } from "./ui";

const ITEM_KEYS = ["platform", "pages", "products", "apps", "addons", "custom"] as const;
type ItemKey = (typeof ITEM_KEYS)[number];

// Every figure is computed from the calculator data, so this section can't drift from the prices it explains.
export default async function PricingFactors() {
  const locale = await getLocale();
  const t = await getTranslations("PricingFactors");
  // Intl handles locale order and spacing: "€200" / "200 €" (no-break space), "€100 – €120" / "100–120 €".
  const money = new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  const num = (n: number) => n.toLocaleString(locale);
  const eur = (n: number) => money.format(n);
  const range = (prices: number[]) => money.formatRange(Math.min(...prices), Math.max(...prices));

  const { shopify: sh, wordpress: wp } = CALCULATOR_CONFIG;
  const [s1, s2, s3] = sh.productImportTiers;
  const [w1, w2, w3] = wp.productImportTiers;
  const addon = Object.fromEntries(ADDON_OPTIONS.map((a) => [a.id, eur(a.price)]));

  const values: Record<ItemKey, Record<string, string>> = {
    platform: {
      price: eur(Math.min(sh.basePrice, wp.basePrice, ...WIX_TIERS.map((w) => w.price))),
      shopify: eur(sh.basePrice),
      wordpress: eur(wp.basePrice),
      wixTiers: new Intl.ListFormat(locale, { type: "disjunction" }).format(WIX_TIERS.map((w) => eur(w.price))),
    },
    pages: {
      range: range([sh.additionalPagePrice, wp.additionalPagePrice]),
      shopify: eur(sh.additionalPagePrice),
      wordpress: eur(wp.additionalPagePrice),
    },
    products: {
      range: range([s1, s2, s3, w1, w2, w3].map((tier) => tier.price)),
      s1: eur(s1.price),
      s2: eur(s2.price),
      s3: eur(s3.price),
      w1: eur(w1.price),
      w2: eur(w2.price),
      w3: eur(w3.price),
      n1: num(s1.maxProducts),
      n2: num(s2.maxProducts),
    },
    apps: {
      range: range([sh.pluginPrice, wp.pluginPrice]),
      shopify: eur(sh.pluginPrice),
      wordpress: eur(wp.pluginPrice),
    },
    addons: { range: range(ADDON_OPTIONS.map((a) => a.price)), ...addon },
    custom: {},
  };

  const [lead, ...rest] = ITEM_KEYS;

  return (
    <section className="bg-white py-20 text-[#111214] md:py-28">
      <div className="px-page-9">
        <div className="mx-auto max-w-[1280px]">
          {/* Header */}
          <div className="grid gap-8 lg:grid-cols-12 lg:items-end lg:gap-16">
            <div className="lg:col-span-6">
              <Eyebrow section className="mb-3">
                {t("eyebrow")}
              </Eyebrow>
              <h2 className="section-title tracking-[-0.03em] text-titleInk text-balance">{t("title")}</h2>
            </div>
            <p className="section-desc font-geist text-black/55 lg:col-span-5 lg:col-start-8 lg:pb-2">
              {t("intro")}
            </p>
          </div>

          <div className="mt-12 grid gap-10 md:mt-16 lg:grid-cols-12 lg:gap-16">
            {/* Lead card: the base package */}
            <div className="lg:col-span-5">
              <div className="relative overflow-hidden rounded-xs bg-[#0D1F1F] p-8 text-[#FAFAFA] shadow-[0_30px_60px_-35px_rgba(13,31,31,0.8)] md:p-10 lg:sticky lg:top-28">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-emerald/15 blur-[80px]"
                />
                <div className="relative flex items-baseline justify-between font-geist text-sm">
                  <span className="font-medium">{t(`items.${lead}.term`)}</span>
                  <span className="text-xs tabular-nums text-white/40">01</span>
                </div>
                <p className="relative mt-10 font-outfit text-[52px] font-medium leading-none tracking-[-0.04em] tabular-nums md:text-[64px]">
                  <Price>{t(`items.${lead}.figure`, values[lead])}</Price>
                </p>
                <p className="relative mt-3 font-geist text-sm text-emerald">{t(`items.${lead}.unit`)}</p>
                <p className="relative mt-8 border-t border-white/10 pt-8 font-geist text-[15px] leading-relaxed text-white/75">
                  <Price>{t(`items.${lead}.text`, values[lead])}</Price>
                </p>
                <div className="relative mt-10 flex flex-col items-start gap-5" data-no-cascade>
                  <a
                    href="#platform"
                    className="group inline-flex h-12 items-center gap-2.5 rounded-xs bg-emerald px-6 font-geist text-[15px] text-[#0D1F1F] transition-colors hover:bg-[#34d399]"
                  >
                    {t("calculateCta")}
                    <ArrowUp
                      aria-hidden="true"
                      className="h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5"
                      strokeWidth={1.8}
                    />
                  </a>
                  <Link
                    href="/booking?source=pricing-factors&type=cta"
                    className="font-geist text-sm underline decoration-white/40 underline-offset-4 transition-colors hover:decoration-white"
                  >
                    {t("callCta")}
                  </Link>
                </div>
              </div>
            </div>

            {/* Factor list */}
            <div className="lg:col-span-7">
              <dl className="border-t border-black/10">
                {rest.map((key, i) => (
                  <div
                    key={key}
                    className="group grid gap-4 border-b border-black/10 py-7 transition-colors sm:grid-cols-[1fr_auto] sm:gap-10"
                  >
                    <div>
                      <dt className="flex items-baseline gap-3">
                        <span className="font-geist text-xs tabular-nums text-black/35">
                          {String(i + 2).padStart(2, "0")}
                        </span>
                        <span className="font-geist text-[17px] font-medium text-[#111214]">
                          {t(`items.${key}.term`)}
                        </span>
                      </dt>
                      <dd className="mt-2.5 max-w-[52ch] font-geist text-sm leading-relaxed text-black/55">
                        <Price>{t(`items.${key}.text`, values[key])}</Price>
                      </dd>
                    </div>
                    <dd className="sm:text-right">
                      <span className="block whitespace-nowrap font-outfit text-[28px] font-medium leading-none tracking-[-0.03em] tabular-nums md:text-[32px]">
                        <Price>{t(`items.${key}.figure`, values[key])}</Price>
                      </span>
                      <span className="mt-2 block font-geist text-[13px] text-black/45">{t(`items.${key}.unit`)}</span>
                    </dd>
                  </div>
                ))}
              </dl>

              {/* data-no-cascade: these are client Links; CascadeLinks would rewrite them before hydration. */}
              <ul className="mt-8 space-y-4" data-no-cascade>
                {[
                  { href: "/blog/shopify-website-cost-usa-2026", label: t("guideLink") },
                  { href: "/seo-package", label: t("seoLink") },
                ].map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="group inline-flex items-center gap-3 font-geist text-base text-[#111214] transition-colors hover:text-black/60"
                    >
                      {l.label}
                      <ArrowRight
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1"
                        strokeWidth={1.6}
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
