"use client";

import DitherIllustration, { type DitherName } from "./DitherIllustration";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import PillCta from "@/components/ui/PillCta";
import LoopRail, { RAIL_EASE } from "@/components/ui/LoopRail";
import { cn } from "@/lib/utils/cn";

interface ServiceItem {
  id: string;
  titleKey: string;
  descriptionKey: string;
  image: DitherName;
}

const servicesData: ServiceItem[] = [
  {
    id: "1",
    titleKey: "item1.title",
    descriptionKey: "item1.description",
    image: "ecommerce-projects-delivered-icon",
  },
  {
    id: "2",
    titleKey: "item2.title",
    descriptionKey: "item2.description",
    image: "ecommerce-conversion-rate-uplift-icon",
  },
  {
    id: "3",
    titleKey: "item3.title",
    descriptionKey: "item3.description",
    image: "client-satisfaction-guarantee-icon",
  },
  {
    id: "4",
    titleKey: "item4.title",
    descriptionKey: "item4.description",
    image: "mobile-experience-optimization-icon",
  },
  {
    id: "5",
    titleKey: "item5.title",
    descriptionKey: "item5.description",
    image: "lightning-fast-load-time-icon",
  },
  {
    id: "6",
    titleKey: "item6.title",
    descriptionKey: "item6.description",
    image: "ongoing-ecommerce-growth-partnership-icon",
  },
];

function ServiceCard({
  item,
  active,
  onSelect,
}: {
  item: ServiceItem;
  active: boolean;
  onSelect: () => void;
}) {
  const t = useTranslations("Services");

  return (
    <article
      aria-hidden={!active}
      onClick={active ? undefined : onSelect}
      className={cn(
        "relative w-[300px] shrink-0 transition-opacity duration-[550ms] ease-out sm:w-[340px] lg:w-[380px]",
        active ? "opacity-100" : "cursor-pointer opacity-45",
      )}
    >
      <div className="relative transition-transform duration-[450ms] hover:translate-y-1.5">
        <div className="rounded-xs bg-[#eeedea] p-4">
          <div className="relative aspect-[11/10] overflow-hidden rounded-xs bg-white">
            <DitherIllustration name={item.image} active={active} />
          </div>
          <h3 className="mt-3 truncate font-outfit text-lg font-medium leading-snug text-gray-900">
            {t(item.titleKey)}
          </h3>
        </div>

        <div
          className={cn(
            "mt-2 rounded-xs bg-[#eeedea] p-4 pb-5 transition-[opacity,transform] duration-[550ms]",
            active ? "pointer-events-auto translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0",
          )}
          style={{ transitionTimingFunction: `ease, ${RAIL_EASE}` }}
        >
          <p className="font-geist text-sm font-medium leading-[1.4] text-gray-900">
            {t(item.descriptionKey)}
          </p>
          <Link
            href="/booking?source=services&type=cta"
            tabIndex={active ? 0 : -1}
            className="mt-3 inline-block max-lg:mt-0 max-lg:-mb-3 max-lg:py-3 font-geist text-sm font-medium text-gray-900 underline-offset-4 transition-opacity duration-400 hover:opacity-75 focus-visible:underline focus-visible:outline-none"
          >
            {t("explore")}
          </Link>
        </div>
      </div>
    </article>
  );
}

function ServicesRail() {
  const t = useTranslations("Services");

  return (
    <LoopRail
      count={servicesData.length}
      label={t("sectionTitle")}
      headerLabel={t("railLabel")}
      liveText={(i) => t(servicesData[i].titleKey)}
      className="pb-12 pt-6 md:pb-[72px] md:pt-8"
      renderSlide={({ index, active, onSelect }) => (
        <ServiceCard item={servicesData[index]} active={active} onSelect={onSelect} />
      )}
    />
  );
}

/**
 * Institute of Health pattern: an auto-advancing looped rail where the centred
 * card lights up, its overview panel rises in below, and a header card counts.
 */
export default function Services() {
  const t = useTranslations("Services");

  return (
    <section className="bg-white pt-14 md:pt-20 lg:pt-24">
      <div className="px-page-9">
        <div className="max-w-full lg:w-2/3">
          <p className="section-eyebrow mb-3 font-geist-mono font-medium uppercase text-eyebrow">{t("eyebrow")}</p>
          <h2 className="section-title text-titleInk text-balance">
            {t("sectionTitle")}
          </h2>
          <p className="section-desc mt-4 max-w-xl font-geist text-textGray">
            {t("sectionSubtitle")}
          </p>
          <PillCta href="/booking?source=services-header&type=cta" size="sm" className="mt-8">
            {t("explore")}
          </PillCta>
        </div>
      </div>

      <ServicesRail />
    </section>
  );
}
