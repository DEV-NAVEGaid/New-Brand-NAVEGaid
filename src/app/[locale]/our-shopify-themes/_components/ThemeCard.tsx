import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { formatThemePrice } from "@/lib/themes/format";
import type { ShopifyTheme } from "@/lib/schemas/shopifyTheme";

// --- Theme Card ---
const palettes = {
  cream: {
    card: "bg-[#fffbf1]",
    preview: "border-[#111] lg:border-[#050505]",
    details: "bg-black text-white",
  },
  cyan: {
    card: "bg-[#eefeff]",
    preview: "border-[#00dbea] lg:border-[#00f5ff]",
    details: "bg-[#00eaf3] text-[#111] lg:bg-[#00f5ff] lg:text-black",
  },
} as const;

/** Cards alternate cream and cyan by their position in the grid, as in the design. */
export default function ThemeCard({ theme, index }: { theme: ShopifyTheme; index: number }) {
  const t = useTranslations("OurShopifyThemes.directory");
  const locale = useLocale();
  const palette = palettes[index % 2 === 0 ? "cream" : "cyan"];
  const fullName = `${theme.name} ${theme.variant}`;
  const buttonBase =
    "flex h-11 flex-1 items-center justify-center rounded-[2px] font-geist text-[10px] uppercase transition-opacity hover:opacity-80 lg:h-[26px] lg:rounded-xs lg:text-[8px]";

  return (
    <article className={`flex flex-col gap-[18px] overflow-hidden pt-[18px] lg:gap-5 lg:pt-0 ${palette.card}`}>
      {/* Template information */}
      <div className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-3.5 px-3.5 lg:grid-cols-[1fr_135px] lg:gap-y-[5px] lg:pb-2.5 lg:pl-[18px] lg:pr-[17px] lg:pt-[18px]">
        <h3 className="self-center font-outfit text-sm font-semibold text-[#444] lg:self-start lg:text-[#414147]">
          {theme.name} <span className="lg:text-[#929296]">{theme.variant}</span>
        </h3>
        <p className="self-center justify-self-end font-geist text-base font-bold text-[#111] lg:font-semibold lg:text-black">
          {formatThemePrice(theme.price, locale)}
        </p>

        <p className="col-span-2 font-geist text-xs leading-[1.5] text-[#777] lg:col-span-1 lg:max-w-[310px] lg:text-[10px] lg:leading-3 lg:text-[#929296]">
          {theme.description[locale === "de" ? "de" : "en"]}
        </p>

        <div className="col-span-2 row-start-4 flex gap-2 lg:col-span-1 lg:col-start-2 lg:row-start-2 lg:mt-[7px]">
          {/* No demo yet: show the button disabled rather than a link to nowhere */}
          {theme.previewUrl ? (
            <a
              href={theme.previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`${buttonBase} border-[0.6px] bg-white text-[#111] lg:border-[0.5px] lg:text-black ${palette.preview}`}
            >
              {t("livePreview")}
            </a>
          ) : (
            <span
              aria-disabled
              className={`${buttonBase} cursor-not-allowed border-[0.6px] bg-white text-[#111] opacity-40 hover:opacity-40 lg:border-[0.5px] lg:text-black ${palette.preview}`}
            >
              {t("livePreview")}
            </span>
          )}
          <Link
            href={`/our-shopify-themes/${theme.slug}`}
            className={`${buttonBase} lg:w-[58px] lg:flex-none ${palette.details}`}
          >
            {t("details")}
          </Link>
        </div>

        <ul className="col-span-2 row-start-3 flex flex-wrap gap-[5px] lg:mt-2">
          {theme.tags.map((tag) => (
            <li
              key={tag}
              className="bg-[#efeeee] px-1 py-[3px] font-geist text-[8px] text-[#777] lg:px-[3px] lg:py-0.5 lg:text-[#858584]"
            >
              {tag}
            </li>
          ))}
        </ul>
      </div>

      {/* Website previews */}
      <div className="relative h-[300px] overflow-hidden lg:h-[371px]">
        <Image
          src={theme.homeImage.src}
          alt={t("previewAlt", { name: fullName })}
          width={theme.homeImage.width}
          height={theme.homeImage.height}
          sizes="(min-width: 1024px) 300px, 45vw"
          className="absolute left-[2.5%] top-0 h-auto w-[45%] max-w-none"
        />
        <Image
          src={theme.productImage.src}
          alt=""
          width={theme.productImage.width}
          height={theme.productImage.height}
          sizes="(min-width: 1024px) 320px, 47vw"
          className="absolute left-[50%] top-0 h-auto w-[47%] max-w-none"
        />
      </div>
    </article>
  );
}
