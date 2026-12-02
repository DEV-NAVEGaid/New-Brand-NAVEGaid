"use client";

import { useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { gsap } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { getRelatedPosts } from "@/lib/data/blog";
import BlogCard from "../../_components/BlogCard";
import ReadCursor from "../../_components/ReadCursor";

interface RelatedPostsProps {
  currentSlug: string;
}

export default function RelatedPosts({ currentSlug }: RelatedPostsProps) {
  const t = useTranslations("BlogPost");
  const relatedPosts = getRelatedPosts(currentSlug, useLocale(), 3);
  const sectionRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!sectionRef.current) return;
      const cards = sectionRef.current.querySelectorAll(".related-card");

      cards.forEach((card, i) => {
        gsap.fromTo(
          card,
          { y: 60, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.8,
            delay: i * 0.15,
            ease: "power2.out",
            scrollTrigger: {
              trigger: card,
              start: "top 88%",
              toggleActions: "play none none none",
            },
          }
        );
      });
      // useGSAP reverts its own tweens and triggers on unmount; killing every
      // ScrollTrigger here also killed other sections' animations.
    },
    { scope: sectionRef }
  );

  if (relatedPosts.length === 0) return null;

  return (
    <section ref={sectionRef} className="bg-white py-16 sm:py-24">
      <ReadCursor />
      <div className="px-page-9">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4 sm:mb-12">
          <h2 className="section-title tracking-[-0.03em] text-titleInk">
            {t("readNext")}
          </h2>
          <Link
            href="/blog"
            className="font-geist-mono text-xs uppercase tracking-[0.12em] text-textGray transition-colors hover:text-bgDark"
          >
            {t("backToBlog")} →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {relatedPosts.map((post) => (
            <div key={post.slug} className="related-card">
              <BlogCard post={post} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
