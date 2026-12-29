import Image from "next/image";
import { useTranslations } from "next-intl";

// --- Types ---
interface Feature {
  key: string;
  icon?: string;
  image?: { src: string; width: number; height: number; className: string };
}

// --- Data ---
// Desktop crops each screenshot into a 251px window; mobile shows it whole.
const columns: Feature[][] = [
  [
    {
      key: "productSystem",
      image: {
        src: "/our-shopify-themes/editor-products.png",
        width: 1313,
        height: 708,
        className: "lg:-ml-[2%] lg:-mt-[26px] lg:w-[102%] lg:max-w-none",
      },
    },
    { key: "builtForShopify", icon: "/our-shopify-themes/zap.svg" },
    { key: "themeBased", icon: "/our-shopify-themes/blocks.svg" },
    { key: "shopActions", icon: "/our-shopify-themes/pointer.svg" },
  ],
  [
    {
      key: "layouts",
      image: {
        src: "/our-shopify-themes/editor-layouts.png",
        width: 1315,
        height: 817,
        className: "",
      },
    },
    { key: "customization", icon: "/our-shopify-themes/ruler.svg" },
    { key: "mobileReady", icon: "/our-shopify-themes/monitor.svg" },
    { key: "support", icon: "/our-shopify-themes/laptop.svg" },
  ],
];

// --- Main WhyOurThemes Section ---
export default function WhyOurThemes() {
  const t = useTranslations("OurShopifyThemes.why");

  return (
    <section className="mx-auto flex max-w-[1300px] flex-col gap-9 bg-white px-3 sm:px-5 pb-16 lg:gap-[41px] lg:px-0 lg:pb-[72px] lg:pt-[29px]">
      {/* Section introduction */}
      <div className="flex flex-col gap-3 text-center lg:items-center">
        <p className="section-eyebrow font-geist-mono text-eyebrow">{t("eyebrow")}</p>
        <h2 className="section-title tracking-[-0.6px] text-titleInk lg:max-w-[560px] lg:capitalize lg:tracking-normal">
          {t("title")}
        </h2>
        <p className="section-desc font-geist text-[#777]">
          {t("subtitleLine1")}
          <br />
          {t("subtitleLine2")}
        </p>
      </div>

      {/* Features */}
      <div className="flex flex-col gap-9 lg:grid lg:grid-cols-2 lg:gap-20 lg:px-[84px]">
        {columns.map((features, i) => (
          <div key={i} className="flex flex-col gap-8 lg:gap-10">
            {features.map((feature) => (
              <FeatureItem key={feature.key} feature={feature} />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

// --- Feature Item ---
function FeatureItem({ feature }: { feature: Feature }) {
  const t = useTranslations(`OurShopifyThemes.why.features.${feature.key}`);

  return (
    <div className="flex flex-col gap-3 lg:min-h-[96px] lg:gap-[11px]">
      {feature.image && (
        <div className="overflow-hidden rounded-[2px] lg:h-[251px]">
          <Image
            src={feature.image.src}
            alt={t("imageAlt")}
            width={feature.image.width}
            height={feature.image.height}
            sizes="(min-width: 1024px) 510px, 100vw"
            className={`h-auto w-full ${feature.image.className}`}
          />
        </div>
      )}
      <div className="flex flex-col gap-3 lg:gap-2.5">
        <p className="flex h-4 items-center gap-[7px] font-geist text-[9px] text-[#777] lg:text-[8.5px] lg:leading-3">
          {feature.icon && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={feature.icon} alt="" aria-hidden width={16} height={16} />
          )}
          {t("label")}
        </p>
        <div className="flex flex-col gap-2 lg:gap-[5px]">
          <h3 className="font-outfit text-lg font-semibold leading-[1.35] text-[#333] lg:leading-normal lg:text-[#292929]">
            {t("title")}
          </h3>
          <p className="font-geist text-[13px] leading-[1.7] text-[#777] lg:text-sm lg:leading-[22px]">
            {t("body")}
          </p>
        </div>
      </div>
    </div>
  );
}
