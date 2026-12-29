"use client";

import { useState } from "react";
import { ArrowRight, MapPin, ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";

const STAT_KEYS = ["projects", "growth", "satisfaction", "retention"] as const;
const MAP_QUERY = "3 Polyviou Dimitrakopoulou, Nicosia, Cyprus";

/** Office map beside the "Speak to an Expert" card and the four headline stats. */
export default function ContactExpert() {
  const tExpert = useTranslations("ContactPage.expertCard");
  const tStats = useTranslations("ContactPage.stats");
  // Google receives the visitor's IP address with the map, so it waits for a click.
  const [showMap, setShowMap] = useState(false);

  return (
    <section className="bg-white py-20 md:py-28">
      <div className="px-page-9">
        {/* Section heading */}
        <div className="mb-12 grid gap-6 md:mb-16 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="section-eyebrow mb-3 inline-flex items-center gap-2 font-geist-mono uppercase tracking-[0.18em] text-eyebrow">
              <span className="h-1.5 w-1.5 rounded-full bg-bgDark" />
              {tExpert("eyebrow")}
            </p>
            <h2 className="section-title tracking-tight text-titleInk">
              {tExpert("title")}
            </h2>
          </div>
          {tExpert("description") ? (
            <p className="section-desc font-geist text-gray-500 lg:col-span-5">
              {tExpert("description")}
            </p>
          ) : null}
        </div>

        <div className="grid gap-4 lg:grid-cols-12">
          {/* Map */}
          <div className="relative min-h-[380px] overflow-hidden rounded-xs border border-black/10 bg-white lg:col-span-7 lg:min-h-[520px]">
            {showMap ? (
              <iframe
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3260.5!2d33.3823!3d35.1856!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x14de1752b9!2s3%20Polyviou%20Dimitrakopoulou%2C%20Nicosia%2C%20Cyprus!5e0!3m2!1sen!2sus!4v1704200000000!5m2!1sen!2sus"
                style={{ border: 0 }}
                allowFullScreen
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                title="NAVEGAID LTD Office Location"
                className="absolute inset-0 h-full w-full grayscale-[85%] contrast-[1.05] transition-[filter] duration-500 hover:grayscale-0"
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#f3f5f4] px-6 pb-24 text-center">
                <button
                  type="button"
                  onClick={() => setShowMap(true)}
                  className="inline-flex h-12 items-center rounded-xs bg-bgDark px-6 font-geist text-[15px] text-white transition-colors hover:bg-bgDark/90"
                >
                  {tExpert("showMap")}
                </button>
                <p className="max-w-[36ch] font-geist text-sm text-black/65">{tExpert("mapNotice")}</p>
              </div>
            )}

            {/* Address card */}
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-4 rounded-xs bg-bgDark/95 p-4 text-white shadow-xl backdrop-blur sm:right-auto sm:min-w-[340px]">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xs bg-white/10">
                  <MapPin className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-geist text-[11px] uppercase tracking-[0.16em] text-white/50">
                    {tExpert("officeLabel")}
                  </p>
                  <p className="mt-1 font-geist text-sm leading-snug">{tExpert("address")}</p>
                </div>
              </div>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(MAP_QUERY)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={tExpert("directions")}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xs bg-white text-bgDark transition-transform hover:-translate-y-0.5"
              >
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Expert card + stats */}
          <div className="relative isolate flex flex-col overflow-hidden rounded-xs bg-bgDark text-white lg:col-span-5">
            <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 -z-10 h-72 w-72 rounded-full bg-[#1f4a46]/60 blur-[100px]" />

            <div className="flex flex-1 flex-col p-7 md:p-9">
              <h3 className="font-outfit text-2xl font-light md:text-[32px] md:leading-tight">
                {tExpert("ctaTitle")}
              </h3>
              <p className="mt-3 font-geist text-sm leading-relaxed text-white/60">
                {tExpert("ctaDescription")}
              </p>

              <Link
                href="/booking?source=contact-cta&type=cta"
                className="group mt-8 flex h-14 items-center justify-between rounded-xs bg-white pl-5 pr-2 font-geist text-[15px] text-bgDark transition-colors hover:bg-white/90"
              >
                {tExpert("cta")}
                <span className="flex h-10 w-10 items-center justify-center rounded-xs bg-bgDark text-white">
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            </div>

            <dl className="grid grid-cols-2 border-t border-white/10">
              {STAT_KEYS.map((key, i) => (
                <div
                  key={key}
                  className={`flex flex-col justify-between gap-6 p-6 md:p-7 ${
                    i % 2 === 0 ? "border-r border-white/10" : ""
                  } ${i < 2 ? "border-b border-white/10" : ""}`}
                >
                  <dd className="font-outfit text-3xl font-light md:text-4xl">
                    {tStats(`${key}.value`)}
                  </dd>
                  <dt className="font-geist text-xs leading-snug text-white/50">
                    {tStats(`${key}.label`)}
                  </dt>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
