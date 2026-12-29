"use client";

import Image from "next/image";
import { Link } from "@/i18n/routing";
import { useFormatter, useTranslations } from "next-intl";
import type { BlogPost } from "@/lib/data/blog";
import { AuthorAvatar } from "./AuthorAvatar";

interface BlogCardProps {
  post: BlogPost;
  variant?: "default" | "featured" | "compact";
  /** Default-card title level: h2 on the blog index (cards sit right under the h1), h3 inside a titled section. */
  headingLevel?: "h2" | "h3";
  /** Default-card cover loading: "eager" when the card sits in a page's first two sections. */
  loading?: "eager" | "lazy";
}

export default function BlogCard({ post, variant = "default", headingLevel = "h3", loading = "lazy" }: BlogCardProps) {
  const t = useTranslations("BlogPage");
  const format = useFormatter();
  const Heading = headingLevel;
  // Describes the cover image itself; falls back to the title for posts without one.
  const coverAlt = t.has(`posts.${post.slug}.coverAlt`) ? t(`posts.${post.slug}.coverAlt`) : t(`posts.${post.slug}.title`);

  // UTC so a date-only string like "2026-03-30" never shows as the 29th west of Greenwich.
  const formattedDate = (
    <time dateTime={post.publishedAt}>
      {format.dateTime(new Date(post.publishedAt), { dateStyle: "long", timeZone: "UTC" })}
    </time>
  );

  if (variant === "compact") {
    return (
      <Link
        href={`/blog/${post.slug}`}
        className="group flex gap-4 items-start"
      >
        <div className="relative w-20 h-[60px] rounded-xs overflow-hidden shrink-0">
          {post.coverImage ? (
            <Image
              src={post.coverImage}
              alt={coverAlt}
              fill
              sizes="80px"
              className="object-cover group-hover:scale-105 transition-transform duration-500"
            />
          ) : (
            <div className="w-full h-full bg-linear-to-br from-bgDark to-gray-700" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-geist text-xs text-textGray mb-1">
            {formattedDate}
          </p>
          <h3 className="font-outfit text-sm font-medium text-bgDark line-clamp-2 group-hover:text-accentBlue transition-colors">
            {t(`posts.${post.slug}.title`)}
          </h3>
        </div>
      </Link>
    );
  }

  const date = new Date(post.publishedAt);
  // "25 November 2026" in both locales, uppercased by CSS; UTC as above.
  const metaDate = (
    <time dateTime={post.publishedAt}>
      {format.dateTime(date, { day: "numeric", timeZone: "UTC" })}{" "}
      {format.dateTime(date, { month: "long", timeZone: "UTC" })}{" "}
      {format.dateTime(date, { year: "numeric", timeZone: "UTC" })}
    </time>
  );
  const isFeatured = variant === "featured";
  const FeaturedHeading = isFeatured ? "h2" : Heading;

  // Default and featured: borderless image with the category on it, read time, title, author and date.
  return (
    // data-read-cursor: ReadCursor swaps the mouse pointer for a "READ" label over the card.
    <Link
      href={`/blog/${post.slug}`}
      data-read-cursor
      className="group flex h-full flex-col [@media(hover:hover)_and_(pointer:fine)]:cursor-none"
    >
      <div
        className={`relative aspect-16/10 overflow-hidden rounded-xs bg-gray-100 ${isFeatured ? "lg:aspect-video" : ""}`}
      >
        {post.coverImage ? (
          <Image
            src={post.coverImage}
            alt={coverAlt}
            fill
            className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
            sizes={
              isFeatured
                ? "(max-width: 1024px) 100vw, 66vw"
                : "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            }
            priority={isFeatured}
            loading={isFeatured ? undefined : loading}
          />
        ) : (
          <div className="w-full h-full bg-linear-to-br from-bgDark to-gray-700" />
        )}
        <span className="absolute top-3 left-3 rounded-xs bg-white/90 px-2 py-1 font-geist-mono text-xs uppercase text-bgDark backdrop-blur-sm">
          {t(`categories.${post.categoryKey}`)}
        </span>
      </div>

      <p className="mt-5 font-geist-mono text-xs uppercase tracking-[0.12em] text-textGray">
        {t("minRead", { minutes: post.readTime })}
      </p>

      <FeaturedHeading
        className={`mt-2 font-outfit font-normal text-bgDark transition-colors duration-300 group-hover:text-accentBlue ${
          isFeatured
            ? "text-[28px] leading-[1.15] tracking-[-0.02em] sm:text-4xl lg:text-[40px]"
            : "text-[22px] leading-[1.2] tracking-[-0.01em] line-clamp-2"
        }`}
      >
        {t(`posts.${post.slug}.title`)}
      </FeaturedHeading>

      {isFeatured && (
        <p className="mt-3 max-w-2xl font-geist text-base leading-relaxed text-textGray line-clamp-2">
          {t(`posts.${post.slug}.excerpt`)}
        </p>
      )}

      {/* Author bottom-left, date bottom-right; mt-auto lines rows up across a grid row. */}
      <div className={`${isFeatured ? "mt-5" : "mt-auto pt-4"} flex items-center justify-between gap-4 font-geist-mono text-xs uppercase tracking-[0.12em] text-textGray`}>
        <span className="flex min-w-0 items-center gap-2">
          <span className="relative h-6 w-6 shrink-0 overflow-hidden rounded-full">
            <AuthorAvatar author={post.author} sizes="24px" loading={isFeatured ? "eager" : loading} initialsClassName="text-[9px]" />
          </span>
          <span className="truncate">{post.author.name}</span>
        </span>
        <span className="shrink-0">{metaDate}</span>
      </div>
    </Link>
  );
}
