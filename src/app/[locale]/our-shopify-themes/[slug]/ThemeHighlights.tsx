import Image from "next/image";
import type { ThemeFeatureGroup, ThemeHighlight } from "@/lib/schemas/shopifyTheme";

/** The theme's main selling points: name, tagline and price, then up to three image cards. */
export function ThemeHighlights({
  name,
  tagline,
  price,
  by,
  highlights,
  lang,
}: {
  name: string;
  tagline: string;
  price: string;
  by: string;
  highlights: ThemeHighlight[];
  lang: "en" | "de";
}) {
  return (
    <section className="mx-auto max-w-[1440px] px-3 sm:px-5 pt-14 lg:px-16 lg:pt-24">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        <div className="min-w-0">
          <h2 className="section-title tracking-[-0.02em] text-titleInk">{name}</h2>
          {tagline && <p className="mt-3 font-geist text-lg font-semibold leading-snug text-[#555] lg:mt-4 lg:text-2xl">{tagline}</p>}
        </div>
        <div className="flex shrink-0 items-baseline gap-3 font-geist lg:flex-col lg:items-end lg:gap-1">
          <p className="text-[28px] font-bold leading-none text-[#111] lg:text-[40px]">
            {price} <span className="text-base font-medium">USD</span>
          </p>
          <p className="text-sm text-[#636262] lg:text-base">{by}</p>
        </div>
      </div>

      <ul className="mt-10 grid gap-10 md:grid-cols-3 md:gap-6 lg:mt-12 lg:gap-12">
        {highlights.map((highlight) => (
          <li key={highlight.image.src + highlight.title.en}>
            <div className="relative aspect-[4/3] overflow-hidden rounded-xs bg-[var(--theme-surface)]">
              <Image
                src={highlight.image.src}
                alt={highlight.title[lang]}
                fill
                sizes="(min-width: 1440px) 420px, (min-width: 768px) 32vw, 100vw"
                // Top-anchored, so a tall screenshot still shows its first screen.
                className="object-cover object-top"
              />
            </div>
            <h3 className="mt-6 font-outfit text-lg font-semibold text-[#111] lg:text-xl">{highlight.title[lang]}</h3>
            <p className="mt-2 font-geist text-base leading-relaxed text-[#636262] lg:text-lg">{highlight.body[lang]}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Every feature of the theme, in titled columns; premium sections carry a badge. */
export function ThemeFeatureList({
  title,
  premiumLabel,
  groups,
  label,
}: {
  title: string;
  premiumLabel: string;
  groups: ThemeFeatureGroup[];
  /** Display text for a stored group or feature name; keys and the premium check stay on the stored name. */
  label: (text: string) => string;
}) {
  return (
    <section className="mx-auto max-w-[1440px] px-3 sm:px-5 pt-14 lg:px-16 lg:pt-24">
      <h2 className="section-title tracking-[-0.01em] text-titleInk">{title}</h2>
      <div className="mt-8 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:mt-10 lg:grid-cols-4">
        {groups.map((group) => (
          <div key={group.name}>
            <h3 className="font-outfit text-lg font-semibold text-[#111] lg:text-xl">{label(group.name)}</h3>
            <ul className="mt-3 space-y-2 font-geist text-base text-[#555] lg:text-lg">
              {group.items.map((item) => (
                <li key={item} className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  {label(item)}
                  {group.premium.includes(item) && (
                    <span className="rounded-xs border border-black/15 bg-[var(--theme-surface)] px-2 py-0.5 text-[11px] font-semibold uppercase leading-tight tracking-[0.08em] text-[var(--theme-dark)]">
                      {premiumLabel}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
