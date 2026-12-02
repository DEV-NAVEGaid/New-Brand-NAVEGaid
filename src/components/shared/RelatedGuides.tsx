"use client";

import { useTranslations } from "next-intl";
import { getPostBySlug, type BlogPost } from "@/lib/data/blog";
import BlogCard from "@/app/[locale]/blog/_components/BlogCard";
import ReadCursor from "@/app/[locale]/blog/_components/ReadCursor";

interface RelatedGuidesProps {
  slugs: string[];
  /** Opt out of the full-viewport height that `screen-sections` pages give their sections. */
  compact?: boolean;
}

/** Links a service page to its supporting blog posts so they aren't link dead ends. */
export function RelatedGuides({ slugs, compact = false }: RelatedGuidesProps) {
  const t = useTranslations("BlogPost");
  const posts = slugs
    .map(getPostBySlug)
    .filter((post): post is BlogPost => post !== undefined);

  if (posts.length === 0) return null;

  return (
    <section className="bg-white py-14 md:py-20" data-screen={compact ? "auto" : undefined}>
      <ReadCursor />
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <h2 className="section-title text-titleInk text-center mb-12">
          {t("relatedArticles")}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map((post) => (
            <BlogCard key={post.slug} post={post} />
          ))}
        </div>
      </div>
    </section>
  );
}
