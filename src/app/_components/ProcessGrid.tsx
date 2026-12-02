"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowUpRight } from "lucide-react";
import { Link } from "@/i18n/routing";
import PillCta from "@/components/ui/PillCta";
import { cn } from "@/lib/utils/cn";

// Dot-matrix icons (generated SVGs in /public), picked per step by its word.
const ICON_DIR = "/images/how-it-works";
const ICON_BY_WORD: Record<string, string> = {
  discover: "process-discover",
  plan: "process-discover",
  entdecken: "process-discover",
  planen: "process-discover",
  build: "process-build",
  bauen: "process-build",
  design: "process-refine",
  refine: "process-refine",
  verfeinern: "process-refine",
  launch: "process-launch",
  grow: "process-grow",
  wachsen: "process-grow",
};
const FALLBACK_ICONS = ["process-discover", "process-refine", "process-build", "process-launch", "process-grow"];

function iconFor(word: string, index: number) {
  const name = ICON_BY_WORD[word.replace("*", "").trim().toLowerCase()] ?? FALLBACK_ICONS[index % FALLBACK_ICONS.length];
  return `${ICON_DIR}/${name}.svg`;
}

/** "Our process" steps as a ruled grid of cells; one cell is lit (hover moves it).
 *  Used on Home (HowItWorks, 4 steps) and About (AboutPage.method, 5 steps). */
export default function ProcessGrid({
  namespace = "HowItWorks",
  ctaHref = "/booking?source=how-it-works&type=cta",
  showEyebrow = true,
}: {
  namespace?: string;
  ctaHref?: string;
  showEyebrow?: boolean;
}) {
  const t = useTranslations(namespace);
  const steps = Object.keys(t.raw("steps") as Record<string, unknown>);
  // The step whose word is marked with * is lit by default (home: "Build*").
  const keyStep = Math.max(0, steps.findIndex((step) => t(`steps.${step}.word`).endsWith("*")));
  const [active, setActive] = useState(keyStep);

  return (
    <section className="bg-white px-page-9 py-20 text-bgDark md:py-28">
      <div className="mx-auto max-w-[1440px]">
        <div className="mb-12 flex flex-col gap-4 md:mb-16 md:flex-row md:items-end md:justify-between">
          <div>
            {showEyebrow && (
              <p className="section-eyebrow mb-3 font-geist-mono font-medium uppercase text-eyebrow">{t("eyebrow")}</p>
            )}
            <h2 className="section-title tracking-[-0.04em] text-titleInk">{t("title")}</h2>
          </div>
          <div className="flex flex-col gap-4">

          <p className="section-desc max-w-md font-outfit tracking-[-0.02em] text-gray-600">
            {t("outro")}
          </p>
          </div>
        </div>

        <ol
          className={cn(
            "relative grid border-y border-[#e6e6e6] sm:grid-cols-2",
            steps.length === 5 ? "lg:grid-cols-5" : steps.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4",
          )}
          onMouseLeave={() => setActive(keyStep)}
        >
          {steps.map((step, i) => {
            const lit = i === active;
            const icon = iconFor(t(`steps.${step}.word`), i);
            return (
              <li
                key={step}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                className={cn(
                  "relative isolate flex min-h-[300px] flex-col overflow-hidden px-7 pb-8 pt-7 transition-colors duration-500 lg:min-h-[340px]",
                  // Rules between cells: 1 col stacks with top rules, 2 cols add a middle rule,
                  // 4 cols use left rules only.
                  "border-[#e6e6e6]",
                  i > 0 && "border-t lg:border-t-0 lg:border-l",
                  i === 1 && "sm:border-t-0",
                  i % 2 === 1 && "sm:border-l",
                  lit ? "text-white" : "text-bgDark",
                )}
              >
                {/* Lit state: a soft, blurred blue glow filling the cell. */}
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-0 -z-10 bg-accentBlue transition-opacity duration-500",
                    "bg-[radial-gradient(120%_90%_at_70%_75%,#0b2a66_0%,#1d4ed8_38%,#3b82f6_62%,#bfdbfe_100%)]",
                    lit ? "opacity-100" : "opacity-0",
                  )}
                />

                {/* Junction dots where the column rules meet the top and bottom rules. */}
                {i > 0 && (
                  <>
                    <span
                      aria-hidden="true"
                      className="absolute -left-[3px] -top-[3px] z-10 hidden size-[5px] rounded-full bg-accentBlue lg:block"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-[3px] -left-[3px] z-10 hidden size-[5px] rounded-full bg-accentBlue lg:block"
                    />
                  </>
                )}

                <span
                  className={cn(
                    "font-geist-mono text-[11px] tracking-[0.08em] transition-colors duration-500",
                    lit ? "text-white/70" : "text-accentBlue/70",
                  )}
                >
                  {`{ ${String(i + 1).padStart(2, "0")} }`}
                </span>

                {/* Icon as a mask, so the dots take the cell's text colour (white when lit). */}
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-8 block size-14 transition-colors duration-500",
                    lit ? "bg-white" : "bg-accentBlue",
                  )}
                  style={{
                    maskImage: `url(${icon})`,
                    WebkitMaskImage: `url(${icon})`,
                    maskSize: "contain",
                    WebkitMaskSize: "contain",
                    maskRepeat: "no-repeat",
                    WebkitMaskRepeat: "no-repeat",
                  }}
                />

                <div className="mt-auto pt-10">
                  <h3 className="font-geist text-xl font-medium tracking-[-0.02em]">{t(`steps.${step}.title`)}</h3>
                  <p
                    className={cn(
                      "mt-2 max-w-[30ch] font-geist text-sm leading-[1.45] transition-colors duration-500",
                      lit ? "text-white/80" : "text-[#6b6b6b]",
                    )}
                  >
                    {t(`steps.${step}.description`)}
                  </p>
                </div>

                <Link
                  href={ctaHref}
                  aria-label={t("cta")}
                  tabIndex={lit ? 0 : -1}
                  className={cn(
                    "absolute right-6 top-6 flex size-12 items-center justify-center rounded-full bg-white text-bgDark transition-all duration-500 hover:scale-105",
                    lit ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0",
                  )}
                >
                  <ArrowUpRight className="size-5" strokeWidth={1.75} />
                </Link>
              </li>
            );
          })}
        </ol>

        <div className="mt-12 flex justify-center md:mt-16">
          <PillCta href={ctaHref}>{t("cta")}</PillCta>
        </div>
      </div>
    </section>
  );
}
