"use client";

import { useRef, useState } from "react";
import { Calendar, Target, FileText, Lightbulb } from "lucide-react";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "react-intersection-observer";
import { useTranslations } from "next-intl";
import DitherGlyph from "@/components/ui/DitherGlyph";
import { CornerTicks, Label } from "./grafit";

export default function NextSteps({
  fromScanner = false,
  bookingType = "",
}: {
  fromScanner?: boolean;
  bookingType?: string;
}) {
  const t = useTranslations("BookingPage.nextSteps");
  const tV = useTranslations("BookingPage.variants");
  const variant = !fromScanner && (bookingType === "ai-ops" ? "aiOps" : bookingType === "migration" ? "migration" : null);
  // A QA scanner visitor already runs Shopify, so step 2 is their report, not a platform choice.
  const step2 = fromScanner ? "sqaStep2" : "step2";
  const sectionRef = useRef<HTMLElement>(null);
  const [hot, setHot] = useState<number | null>(null);
  const { ref: sectionInViewRef, inView } = useInView({ threshold: 0.1, triggerOnce: true });

  const steps = variant
    ? [
        { id: 1, icon: Calendar, title: tV(`${variant}.step1.title`), description: tV(`${variant}.step1.description`) },
        { id: 2, icon: Target, title: tV(`${variant}.step2.title`), description: tV(`${variant}.step2.description`) },
        { id: 3, icon: FileText, title: tV(`${variant}.step3.title`), description: tV(`${variant}.step3.description`) },
      ]
    : [
        { id: 1, icon: Calendar, title: t("step1.title"), description: t("step1.description") },
        { id: 2, icon: Target, title: t(`${step2}.title`), description: t(`${step2}.description`) },
        { id: 3, icon: FileText, title: t("step3.title"), description: t("step3.description") },
      ];

  useGSAP(
    () => {
      if (!sectionRef.current || !inView) return;
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.fromTo(offscreen(sectionRef.current.querySelectorAll(".ns-head")), { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.08 });
      tl.fromTo(offscreen(sectionRef.current.querySelectorAll(".step-card")), { y: 32, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.12 }, "-=0.3");
      tl.fromTo(offscreen(sectionRef.current.querySelector(".ns-info")), { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6 }, "-=0.3");
      return () => {
        tl.kill();
      };
    },
    { scope: sectionRef, dependencies: [inView] }
  );

  return (
    <section
      ref={(node) => {
        sectionRef.current = node;
        sectionInViewRef(node);
      }}
      className="relative bg-paper text-graphite"
    >
      <div className="px-page-6 py-20 md:px-page-10 md:py-28">
        {/* Heading row */}
        <div className="mb-12 grid gap-6 md:mb-16 lg:grid-cols-12 lg:gap-8">
          <div className="ns-head lg:col-span-4 lg:pt-3">
            <Label index="02" className="text-steel">{t("badge")}</Label>
          </div>
          <h2 className="ns-head font-outfit text-[38px] font-normal leading-[1.02] tracking-[-0.04em] sm:text-[52px] lg:col-span-8 lg:text-[64px]">
            {t("header")}
          </h2>
        </div>

        {/* Steps: hairline cells */}
        <div className="grid gap-px border border-black/10 bg-black/10 sm:grid-cols-3">
          {steps.map((step) => (
            <div
              key={step.id}
              onMouseEnter={() => setHot(step.id)}
              onMouseLeave={() => setHot(null)}
              className="step-card group flex min-h-[340px] flex-col bg-paper p-6 transition-colors duration-300 hover:bg-white sm:p-8"
            >
              <div className="flex items-center justify-between font-geist-mono text-[12px] text-steel">
                <span>0{step.id}</span>
                <span>/ 03</span>
              </div>
              <div className="relative my-10 h-24 w-24">
                <DitherGlyph icon={step.icon} cells={26} strokeWidth={1.75} tone="dark" active={hot === step.id} className="absolute inset-0" />
              </div>
              <h3 className="font-outfit text-[22px] font-normal leading-tight tracking-[-0.03em] sm:text-2xl">
                {step.title}
              </h3>
              <p className="mt-3 font-geist text-[15px] leading-relaxed text-[#5b5d66]">{step.description}</p>
            </div>
          ))}
        </div>

        {/* Info box: dark contrast band */}
        <div
          className="ns-info grid gap-8 border border-t-0 border-black/10 bg-graphite p-6 text-paper sm:p-10 md:grid-cols-12 md:items-center"
          onMouseEnter={() => setHot(4)}
          onMouseLeave={() => setHot(null)}
        >
          <div className="relative h-28 w-28 md:col-span-3 md:h-36 md:w-36">
            <DitherGlyph icon={Lightbulb} cells={28} strokeWidth={1.6} active={hot === 4} className="absolute inset-3" />
            <CornerTicks />
          </div>
          <div className="md:col-span-9">
            <h3>
              <Label index="03" className="text-steel">{t("infoBox.title")}</Label>
            </h3>
            <p className="mt-4 max-w-3xl font-outfit text-[22px] font-normal leading-snug tracking-[-0.02em] sm:text-[28px]">
              {variant ? tV(`${variant}.comePrepared`) : t("infoBox.description")}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
