import type { CSSProperties } from "react";
import Image from "next/image";
import { Link } from "@/i18n/routing";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import type { BlogPost } from "@/lib/data/blog";
import { AuthorAvatar } from "../../_components/AuthorAvatar";
import ShareButtons from "./ShareButtons";

interface BlogPostHeroProps {
  post: BlogPost;
}

// Article header: breadcrumb + share actions, title, author left / date right, then the cover.
// Same width as the cover image below it.
export default function BlogPostHero({ post }: BlogPostHeroProps) {
  const t = useTranslations("BlogPage");
  const tPost = useTranslations("BlogPost");
  const locale = useLocale();
  const authorRole = locale === "de" ? (post.author.roleDe ?? post.author.role) : post.author.role;
  const format = useFormatter();
  // Describes the cover image itself; falls back to the title for posts without one.
  const coverAlt = t.has(`posts.${post.slug}.coverAlt`) ? t(`posts.${post.slug}.coverAlt`) : t(`posts.${post.slug}.title`);

  // UTC so a date-only string like "2026-03-30" never shows as the 29th west of Greenwich.
  const formatDate = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "long", timeZone: "UTC" });
  const step = (i: number) => ({ "--d": `${i * 90}ms` }) as CSSProperties;

  return (
    <header className="bg-white pt-32 sm:pt-40">
      <div className="mx-auto w-full max-w-5xl px-3 sm:px-6">
        <div className="enter-up flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between" style={step(0)}>
          {/* Visible breadcrumb, matching the BreadcrumbList in the page's JSON-LD */}
          <nav aria-label={tPost("breadcrumb")}>
            <ol className="flex flex-wrap items-center gap-2 font-geist-mono text-xs uppercase tracking-[0.12em] text-textGray">
              <li>
                <Link href="/" className="transition-colors hover:text-bgDark">
                  {tPost("home")}
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li>
                <Link href="/blog" className="transition-colors hover:text-bgDark">
                  Blog
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li>
                <Link
                  href={`/blog?category=${post.categoryKey}`}
                  className="transition-colors hover:text-bgDark"
                >
                  {t(`categories.${post.categoryKey}`)}
                </Link>
              </li>
            </ol>
          </nav>

          <ShareButtons slug={post.slug} markdown={t(`posts.${post.slug}.content`)} />
        </div>

        <h1
          className="enter-up mt-8 max-w-4xl font-outfit text-[32px] font-normal leading-[1.1] tracking-[-0.03em] text-bgDark text-balance sm:mt-10 sm:text-5xl lg:text-[56px]"
          style={step(1)}
        >
          {t(`posts.${post.slug}.title`)}
        </h1>

        <div
          className="enter-up mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 sm:mt-10"
          style={step(2)}
        >
          <Link href="/about" className="group flex items-center gap-3">
            <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xs">
              <AuthorAvatar author={post.author} sizes="36px" loading="eager" initialsClassName="text-xs" />
            </span>
            <span>
              <span className="block font-geist text-sm font-medium text-bgDark underline-offset-4 group-hover:underline">
                {post.author.name}
              </span>
              {authorRole && (
                <span className="block font-geist text-xs text-textGray">{authorRole}</span>
              )}
            </span>
          </Link>

          <p className="font-geist-mono text-xs uppercase tracking-[0.12em] text-textGray">
            {tPost("publishedOn")} <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>{" "}
            <span aria-hidden>·</span> {t("minRead", { minutes: post.readTime })}
          </p>
        </div>
      </div>

      {post.coverImage && (
        <div className="enter-up mx-auto mt-10 w-full max-w-5xl px-3 sm:px-6 sm:mt-14" style={step(3)}>
          <div className="relative aspect-16/9 overflow-hidden rounded-xs bg-gray-100">
            <Image
              src={post.coverImage}
              alt={coverAlt}
              fill
              sizes="(max-width: 1024px) 100vw, 1024px"
              className="object-cover"
              priority
              fetchPriority="high"
            />
          </div>
        </div>
      )}
    </header>
  );
}
