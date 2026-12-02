import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import PillCta from "@/components/ui/PillCta";
import type { ServiceKey } from "./ExpertiseVisuals";

/*
 * Header on top, then a 2×2 grid of services sharing hairline borders.
 * Hovering a card floods it with the blue gradient and turns its contents white.
 * Dot scenes are static SVGs in public/services/expertise (scripts/generate-expertise-dots.js);
 * their dots are one blue at three opacities, so brightness(0) invert(1) renders them white.
 */
const SERVICES: {
  key: ServiceKey;
  href: string;
  art: { src: string; width: number; height: number };
}[] = [
  {
    key: "ai",
    href: "/booking?source=expertise&type=ai-ops",
    art: { src: "/services/expertise/ai-ops-dots.svg", width: 271, height: 239 },
  },
  {
    key: "build",
    href: "/booking?source=expertise&type=build",
    art: { src: "/services/expertise/shopify-store-build-dots.svg", width: 319, height: 191 },
  },
  {
    key: "migration",
    href: "/booking?source=expertise&type=migration",
    art: { src: "/services/expertise/store-migration-dots.svg", width: 223, height: 191 },
  },
  {
    key: "seo",
    href: "/seo-package",
    art: { src: "/services/expertise/seo-optimization-dots.svg", width: 223, height: 191 },
  },
];

const TAG_KEYS = ["tag1", "tag2", "tag3"] as const;

const pad = (n: number) => String(n).padStart(2, "0");

function ServiceCard({ service, index }: { service: (typeof SERVICES)[number]; index: number }) {
  const t = useTranslations("Expertise");
  const { key, href, art } = service;

  return (
    <Link
      href={href}
      // Inner dividers only: a bottom rule between stacked cards, a right rule on the left column (sm+), none on the outer edge.
      className="group relative isolate flex min-h-[340px] flex-col overflow-hidden border-black/[0.08] not-last:border-b sm:odd:border-r sm:nth-[n+3]:border-b-0 bg-white p-7 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accentBlue md:min-h-[400px] md:p-9"
    >
      {/* Hover state: blue wash with a deep glow near the bottom. */}
      <span
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_68%_78%,rgba(17,30,94,0.55),transparent_32%),linear-gradient(165deg,#b9d3fe_0%,#5d91f6_42%,#3c62d9_100%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100"
      />

      <div className="flex items-start justify-between gap-4">
        <span className="font-mono text-xs tracking-wide text-accentBlue transition-colors duration-500 group-hover:text-white/80">
          {"{"}&nbsp;{pad(index + 1)}&nbsp;{"}"}
        </span>
        <span
          aria-hidden="true"
          className="grid size-14 shrink-0 place-items-center rounded-full bg-white text-gray-900 opacity-0 shadow-[0_6px_20px_rgba(17,24,39,0.12)] transition-all duration-500 group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          <ArrowUpRight className="size-5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </span>
      </div>

      <Image
        src={art.src}
        alt=""
        aria-hidden="true"
        width={art.width}
        height={art.height}
        className="pointer-events-none -mt-6 h-24 w-auto self-start transition-[filter] duration-500 group-hover:brightness-0 group-hover:invert md:h-28"
      />

      <div className="mt-auto pt-10">
        <h3 className="font-outfit text-2xl font-normal leading-snug text-gray-900 transition-colors duration-500 group-hover:text-white">
          {t(`${key}.name`)}
        </h3>
        <p className="mt-3 max-w-[60ch] font-geist lg:line-clamp-2 text-[15px] leading-relaxed text-textGray transition-colors duration-500 group-hover:text-white/85">
          {t(`${key}.description`)}
        </p>
        <ul className="mt-5 flex flex-wrap gap-1.5">
          {TAG_KEYS.map((tag) => (
            <li
              key={tag}
              className="rounded-xs border border-accentBlue/15 bg-white/80 px-2 py-1 font-geist text-xs leading-none text-gray-700 transition-colors duration-500 group-hover:border-white/30 group-hover:bg-white/15 group-hover:text-white"
            >
              {t(`${key}.tags.${tag}`)}
            </li>
          ))}
        </ul>
      </div>
    </Link>
  );
}

export default function Expertise() {
  const t = useTranslations("Expertise");

  return (
    <section className="bg-white py-14 md:py-20 lg:py-24">
      <div className="px-page-9">
        <div className="mx-auto max-w-[1282px]">
          <div className="grid gap-8 lg:grid-cols-2 lg:items-end lg:gap-16">
            <div>
              <p className="section-eyebrow mb-3 font-geist-mono font-medium uppercase tracking-[0.12em] text-eyebrow">
                {t("eyebrow")}
              </p>
              <h2 className="section-title text-titleInk text-balance">
                {t("sectionTitle")}
              </h2>
            </div>
            <div>
              <p className="section-desc max-w-xl font-geist text-textGray">{t("sectionSubtitle")}</p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <PillCta href="/booking?source=expertise-header&type=cta" size="sm">
                  {t("primaryCta")}
                </PillCta>
              </div>
            </div>
          </div>

          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 md:mt-16">
            {SERVICES.map((service, index) => (
              <ServiceCard key={service.key} service={service} index={index} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
