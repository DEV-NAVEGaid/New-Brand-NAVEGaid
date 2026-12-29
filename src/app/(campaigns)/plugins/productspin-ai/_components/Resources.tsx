"use client";

import { useRef, useState } from "react";
import { ChevronRight, ExternalLink } from "lucide-react";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "@/lib/hooks/useInView";
import { useAccordion } from "@/lib/hooks/useAccordion";
import { useTx } from "../_lib/locale";

const sources = [
  {
    label: "Baymard Institute — Product Image UX Research",
    url: "https://baymard.com/blog/ensure-sufficient-image-resolution-and-zoom",
  },
  {
    label: "1WorldSync — Consumer Product Content Benchmark",
    url: "https://go.1worldsync.com/Consumer-Product-Content-Benchmark.html",
  },
  {
    label: "Elastic Path — How True Value Improved Conversions with 360° Images",
    url: "https://www.elasticpath.com/blog/how-true-value-improved-online-conversions-with-360o-images",
  },
  {
    label: "PowerReviews — How Visual UGC Became Fundamental",
    url: "https://www.powerreviews.com/how-visual-ugc-became-fundamental/",
  },
  {
    label: "CXL — How Images Can Boost Your Conversion Rate",
    url: "https://cxl.com/blog/how-images-can-boost-your-conversion-rate/",
  },
  {
    label: "GrabOn — 53 Product Photography Statistics (2026)",
    url: "https://grabon.com/blog/product-photography-statistics/",
  },
  {
    label: "Adobe — Guide to Effective Product Photography",
    url: "https://business.adobe.com/blog/basics/guide-effective-product-photography",
  },
  {
    label: "Think with Google — Mobile Page Speed Benchmarks",
    url: "https://www.thinkwithgoogle.com/",
  },
  {
    label: "MDG Solutions — It's All About the Images (Infographic)",
    url: "https://www.mdgsolutions.com/learn-about-multi-location-marketing/its-all-about-the-images-infographic/",
  },
  {
    label: "Etsy Seller Handbook — Why Product Photography Matters",
    url: "https://www.etsy.com/seller-handbook/article/why-product-photography-is-important/147451496051",
  },
];

export default function ProdspinResources() {
  const tx = useTx();
  const [open, setOpen] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const { ref: inViewRef, inView } = useInView({ threshold: 0.15, triggerOnce: true });
  const accordion = useAccordion({
    isOpen: open,
    onToggle: () => setOpen((o) => !o),
    duration: 350,
  });

  useGSAP(
    () => {
      if (!inView || !sectionRef.current) return;

      gsap.from(offscreen("[data-resources-content]"), {
        opacity: 0, y: 16, duration: 0.5, ease: "power3.out",
      });
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  return (
    <section
      className="bg-bgDark border-t border-white/10 py-10"
      ref={(el) => { sectionRef.current = el; inViewRef(el); }}
    >
      <div data-resources-content className="max-w-7xl mx-auto px-3 sm:px-6">
        <h2
          className="text-sm text-gray-400 mb-2 font-geist"
          style={{ fontWeight: 600 }}
        >
          {tx({ en: "Based on industry research", de: "Auf Basis von Branchenstudien" })}
        </h2>

        <p
          className="text-gray-500 text-xs font-geist leading-relaxed"
          style={{ fontWeight: 400 }}
        >
          {tx({ en: "Statistics cited on this page are sourced from independent research by Baymard Institute, Google/Deloitte, 1WorldSync, PowerReviews, Elastic Path, CXL, and others.", de: "Die Zahlen auf dieser Seite stammen aus unabhängigen Studien, unter anderem von Baymard Institute, Google/Deloitte, 1WorldSync, PowerReviews, Elastic Path und CXL." })}{" "}
          <button
            {...accordion.buttonProps}
            className="text-teal-400 hover:text-teal-300 transition-colors inline-flex items-center gap-1 cursor-pointer font-geist"
            style={{ fontWeight: 600 }}
          >
            {open ? tx({ en: "Hide sources", de: "Quellen ausblenden" }) : tx({ en: "View all sources", de: "Alle Quellen anzeigen" })}
            <ChevronRight
              className="w-3 h-3 transition-transform duration-300"
              style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)" }}
            />
          </button>
        </p>

        <div ref={accordion.contentRef} {...accordion.contentProps}>
          <ul className="pt-5 grid sm:grid-cols-2 gap-x-8 gap-y-2.5">
            {sources.map((source) => (
              <li key={source.url}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gray-500 hover:text-gray-300 text-xs font-geist transition-colors inline-flex items-start gap-1.5"
                >
                  <ExternalLink className="w-3 h-3 mt-0.5 shrink-0" />
                  <span>{source.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
