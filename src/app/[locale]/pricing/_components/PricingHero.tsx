import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils/cn";
import CurrencySwitcher from "@/components/currency/CurrencySwitcher";
import { Price } from "@/components/currency/Price";
import { formatEuro } from "@/lib/currency/convert";
import { enter } from "@/lib/utils/enter";
import { CALCULATOR_CONFIG, WIX_TIERS, type PlatformId } from "@/lib/data/pricing-wizard";
import PixelRocket from "@/components/backgrounds/PixelRocket";
import { ArrowBox, Eyebrow, btnGhost, btnInk } from "./ui";
import { PLATFORM_THEME, PlatformLogo } from "./platformTheme";
import { HeroPlanButton } from "./HeroPlanButton";

const PLANS: PlatformId[] = ["shopify", "wordpress", "wix", "custom"];
const POPULAR: PlatformId = "shopify";

export default async function PricingHero() {
  const locale = await getLocale();
  const t = await getTranslations("PricingHero");
  const tp = await getTranslations("PricingWizard.platforms");

  // Starting prices come from the calculator data so the hero can't drift from it.
  const price: Record<PlatformId, string | null> = {
    shopify: formatEuro(CALCULATOR_CONFIG.shopify.basePrice, locale),
    wordpress: formatEuro(CALCULATOR_CONFIG.wordpress.basePrice, locale),
    wix: formatEuro(Math.min(...WIX_TIERS.map((w) => w.price)), locale),
    custom: null,
  };

  return (
    <section className="relative overflow-hidden bg-white text-[#171719]">
      {/* Faint vertical grid lines */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden px-page-9 lg:block">
        <div className="mx-auto grid h-full max-w-[1440px] grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="border-l border-black/[0.05] last:border-r" />
          ))}
        </div>
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 right-[-10%] h-[520px] w-[520px] rounded-full bg-emerald/10 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[-220px] left-1/2 h-[480px] w-[1100px] -translate-x-1/2 rounded-full bg-[#95BF47]/[0.08] blur-[140px]"
      />

      <div className="relative px-page-9 pt-32 pb-16 sm:pt-36 lg:pt-44 lg:pb-24">
        <div className="mx-auto max-w-[1440px]">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div className="lg:col-span-7">
              <div className="enter-up" style={enter(0)}>
                <Eyebrow>{t("eyebrow")}</Eyebrow>
              </div>
              <h1
                className="enter-up mt-3 font-outfit font-light text-[40px] leading-[1] tracking-[-0.035em] sm:text-[56px] lg:text-[60px] xl:text-[68px] text-balance"
                style={enter(90)}
              >
                {t("title")}
              </h1>
              <p className="enter-up section-desc mt-6 max-w-[38rem] font-geist text-black/55" style={enter(180)}>
                <Price>{t("subtitle")}</Price>
              </p>
              {/* data-no-cascade: CascadeLinks would otherwise rewrite these before the hero hydrates. */}
              <div className="enter-up mt-8 flex flex-wrap gap-3" style={enter(220)} data-no-cascade>
                <a href="#platform" className={btnInk}>
                  {t("ctaPrimary")}
                  <ArrowBox dark />
                </a>
                <Link href="/booking?source=pricing-hero" className={btnGhost}>
                  {t("ctaSecondary")}
                </Link>
              </div>
            </div>

            {/* Pixel-art rocket, the same dithered style as the SEO page's megaphone. Wide screens
                only: stacked under the copy it would only push the plan cards down. */}
            <div className="enter-up hidden lg:col-span-5 lg:block" style={enter(240)}>
              <PixelRocket className="relative aspect-square w-full" />
            </div>
          </div>

          <CurrencySwitcher className="mt-12 lg:mt-16" />

          {/* Plan cards. data-no-cascade: CascadeLinks would otherwise rewrite the buttons before hydration. */}
          <ul
            data-no-cascade
            className="enter-up mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
            style={enter(270)}
          >
            {PLANS.map((id) => {
              const popular = id === POPULAR;
              const theme = PLATFORM_THEME[id];
              const features = t.raw(`plans.${id}.features`) as string[];
              const isQuote = price[id] === null;

              const card = (
                <div className="flex h-full flex-col rounded-[18px] bg-white p-6 text-[#171719] ring-1 ring-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.06),0_12px_32px_-12px_rgba(0,0,0,0.25)] xl:p-7">
                  <div className="flex items-center gap-3">
                    <PlatformLogo id={id} size="sm" />
                    <p className="font-outfit text-[19px] font-normal tracking-[-0.01em] text-[#3b3d45]">
                      {tp(`${id}.name`)}
                    </p>
                  </div>

                  <div className="mt-6">
                    <span className="font-geist text-xs text-black/45">{isQuote ? t("perProject") : t("from")}</span>
                    <p
                      className={cn(
                        "mt-1 font-outfit leading-none tracking-[-0.03em] tabular-nums text-[#111214]",
                        isQuote ? "text-[40px] font-light" : "text-[46px] font-normal",
                      )}
                    >
                      <Price>{price[id] ?? t("quote")}</Price>
                    </p>
                    <p className="mt-2 font-geist text-[12px] text-black/45">{t(`plans.${id}.billing`)}</p>
                  </div>

                  <p className="mt-6 font-geist text-[15px] text-[#3b3d45]">{t(`plans.${id}.tagline`)}</p>

                  <ul className="mt-4 space-y-2.5">
                    {features.map((f) => (
                      <li key={f} className="flex items-start gap-3 font-geist text-[13.5px] leading-snug text-black/65">
                        <span
                          aria-hidden="true"
                          className="mt-[5px] size-[7px] shrink-0 rotate-45 rounded-[1px]"
                          style={{ backgroundColor: theme.brand, opacity: 0.75 }}
                        />
                        <Price>{f}</Price>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-auto pt-8">
                    <HeroPlanButton
                      platform={id}
                      className={cn(
                        "flex h-11 w-full cursor-pointer items-center justify-center rounded-xs font-geist text-[13.5px] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2",
                        isQuote
                          ? "border border-black/15 bg-white text-[#171719] hover:border-black/40"
                          : "bg-bgDark text-white hover:bg-bgDark/85",
                      )}
                    >
                      {t(`plans.${id}.cta`)}
                    </HeroPlanButton>
                    <p className="mt-3 text-center font-geist text-[12px] text-black/45">{t(`plans.${id}.note`)}</p>
                  </div>
                </div>
              );

              return (
                <li key={id} className="h-full">
                  {popular ? (
                    <div
                      className="flex h-full flex-col rounded-[22px] p-[3px] pt-0"
                      style={{ background: `linear-gradient(160deg, ${theme.brand}, #10b981 60%, #0f766e)` }}
                    >
                      <p className="py-2 text-center font-geist text-[12.5px] font-medium text-white">
                        {t("popular")}
                      </p>
                      <div className="flex-1">{card}</div>
                    </div>
                  ) : (
                    card
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
