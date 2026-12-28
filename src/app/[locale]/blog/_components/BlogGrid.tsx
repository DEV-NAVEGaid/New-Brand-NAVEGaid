"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter, usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { getPostsForLocale, categories, type BlogCategory } from "@/lib/data/blog";
import BlogHero from "./BlogHero";
import BlogCard from "./BlogCard";
import ReadCursor from "./ReadCursor";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Grid page size. Pagination is client-side, so posts past page 1 have no crawlable
// link from this index (only from the sitemap and related posts).
// ponytail: fine while the blog has under 15 posts; add /blog/page/[n] routes once it outgrows that.
const POSTS_PER_PAGE = 12;
// Newest posts shown above the filters: one lead article and two beside it.
const FEATURED_COUNT = 3;

export default function BlogGrid() {
  const t = useTranslations("BlogPage");
  const locale = useLocale();
  const blogPosts = useMemo(() => getPostsForLocale(locale), [locale]);
  const router = useRouter();
  const pathname = usePathname();

  const [activeCategory, setActiveCategory] = useState<BlogCategory>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [sort, setSort] = useState<"newest" | "oldest">("newest");

  // Read after loading, not with useSearchParams: the page is prebuilt with every post in its HTML.
  useEffect(() => {
    const category = new URLSearchParams(window.location.search).get("category") as BlogCategory | null;
    if (category && categories.includes(category)) setActiveCategory(category);
  }, []);

  const handleCategoryChange = useCallback(
    (cat: BlogCategory) => {
      setActiveCategory(cat);
      const params = new URLSearchParams(window.location.search);
      if (cat === "all") {
        params.delete("category");
      } else {
        params.set("category", cat);
      }
      const query = params.toString();
      router.replace(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
    },
    [router, pathname]
  );

  const gridRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef<HTMLDivElement>(null);
  // First run is the page load: cards already on screen stay as the server painted them.
  const loaded = useRef(false);

  // Always the newest posts, whatever the filter or sort below them.
  const featuredPosts = useMemo(
    () =>
      [...blogPosts]
        .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
        .slice(0, FEATURED_COUNT),
    [blogPosts]
  );
  const [leadPost, ...sidePosts] = featuredPosts;

  const filteredPosts = useMemo(() => {
    const featuredSlugs = new Set(featuredPosts.map((post) => post.slug));
    // "All" skips the featured posts so they are not listed twice; a category shows all of its posts.
    const list = blogPosts.filter((post) =>
      activeCategory === "all"
        ? !featuredSlugs.has(post.slug)
        : post.categoryKey === activeCategory
    );
    // ISO date strings, so a plain string compare sorts them.
    return list.sort((a, b) =>
      sort === "newest"
        ? b.publishedAt.localeCompare(a.publishedAt)
        : a.publishedAt.localeCompare(b.publishedAt)
    );
  }, [activeCategory, blogPosts, featuredPosts, sort]);

  const totalPages = Math.ceil(filteredPosts.length / POSTS_PER_PAGE);
  const paginatedPosts = filteredPosts.slice(
    (currentPage - 1) * POSTS_PER_PAGE,
    currentPage * POSTS_PER_PAGE
  );

  const filtersRef = useRef<HTMLDivElement>(null);

  const goToPage = (page: number) => {
    setCurrentPage(page);
    filtersRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [activeCategory, sort]);

  useGSAP(
    () => {
      if (!cardsRef.current) return;
      const all = cardsRef.current.querySelectorAll<HTMLElement>(".blog-card-item");
      const cards = loaded.current ? [...all] : offscreen(all);
      loaded.current = true;

      cards.forEach((card, i) => {
        gsap.fromTo(
          card,
          { y: 40, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.6,
            delay: i * 0.1,
            ease: "power2.out",
            scrollTrigger: {
              trigger: card,
              start: "top 90%",
              toggleActions: "play none none none",
            },
          }
        );
      });
      // useGSAP reverts its own tweens and triggers on re-run and unmount; killing every
      // ScrollTrigger here also killed other sections' animations.
    },
    { scope: gridRef, dependencies: [filteredPosts, currentPage] }
  );

  // Build page numbers with ellipsis
  const getPageNumbers = (): (number | "ellipsis")[] => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages: (number | "ellipsis")[] = [1];

    if (currentPage > 3) {
      pages.push("ellipsis");
    }

    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }

    if (currentPage < totalPages - 2) {
      pages.push("ellipsis");
    }

    pages.push(totalPages);
    return pages;
  };

  return (
    <>
      <ReadCursor />
      <BlogHero />

      <section ref={gridRef} data-screen="auto" className="bg-white pb-16 sm:pb-24">
        <div className="px-page-9" ref={cardsRef}>
          {/* Lead article (2/3) with the next two stacked beside it */}
          {leadPost && (
            <div className="grid grid-cols-1 gap-x-8 gap-y-12 pt-10 sm:pt-14 lg:grid-cols-3">
              <div className="blog-card-item lg:col-span-2">
                <BlogCard post={leadPost} variant="featured" />
              </div>
              {sidePosts.length > 0 && (
                <div className="grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-1 lg:gap-y-10">
                  {sidePosts.map((post) => (
                    <div key={post.slug} className="blog-card-item">
                      <BlogCard post={post} headingLevel="h2" loading="eager" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Category chips left, sort right */}
          <div
            ref={filtersRef}
            className="mt-20 mb-10 flex scroll-mt-28 flex-col gap-4 sm:mt-28 sm:mb-12 md:flex-row md:items-center md:justify-between"
          >
            <div className="flex min-w-0 gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {categories
                .filter(
                  (cat) =>
                    cat === "all" ||
                    blogPosts.some((post) => post.categoryKey === cat)
                )
                .map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={activeCategory === cat}
                    onClick={() => handleCategoryChange(cat)}
                    className={`shrink-0 whitespace-nowrap rounded-xs px-4 py-2 font-geist text-sm transition-colors duration-200 ${
                      activeCategory === cat
                        ? "bg-bgDark text-white"
                        : "bg-gray-100 text-textGray hover:bg-gray-200 hover:text-bgDark"
                    }`}
                  >
                    {t(`categories.${cat}`)}
                  </button>
                ))}
            </div>

<div className="flex shrink-0 items-center gap-2 font-geist text-sm text-textGray">
              <span id="blog-sort-label">{t("sortBy")}</span>
              <Select
                value={sort}
                onValueChange={(value) => setSort(value as "newest" | "oldest")}
              >
                <SelectTrigger
                  aria-labelledby="blog-sort-label"
                  className="h-9 w-auto min-w-32 rounded-xs border-gray-200 bg-white px-4 font-geist text-sm text-bgDark shadow-xs transition-colors hover:bg-gray-50 focus:border-gray-300 focus:ring-gray-200"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent
                  align="end"
                  className="min-w-36 rounded-xs border-gray-200 text-bgDark"
                >
                  <SelectItem value="newest" className="rounded-xs focus:bg-gray-100">
                    {t("newest")}
                  </SelectItem>
                  <SelectItem value="oldest" className="rounded-xs focus:bg-gray-100">
                    {t("oldest")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {filteredPosts.length > 0 ? (
            <>
              <div className="grid grid-cols-1 gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
                {paginatedPosts.map((post) => (
                  <div key={post.slug} className="blog-card-item">
                    <BlogCard post={post} headingLevel="h2" />
                  </div>
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-14">
                  <button
                    onClick={() => goToPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="flex items-center gap-1 px-4 py-2 font-geist text-sm font-medium rounded-xs border border-mfBorder text-textGray hover:text-accentBlue hover:border-accentBlue transition-colors disabled:opacity-40 disabled:pointer-events-none"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    {t("pagination.previous")}
                  </button>

                  <div className="flex items-center gap-1">
                    {getPageNumbers().map((page, i) =>
                      page === "ellipsis" ? (
                        <span
                          key={`ellipsis-${i}`}
                          className="w-10 h-10 flex items-center justify-center font-geist text-sm text-textGray"
                        >
                          ...
                        </span>
                      ) : (
                        <button
                          key={page}
                          onClick={() => goToPage(page)}
                          className={`w-10 h-10 flex items-center justify-center font-geist text-sm font-medium rounded-xs transition-colors ${
                            currentPage === page
                              ? "bg-accentBlue text-white"
                              : "text-textGray hover:text-accentBlue hover:bg-accentBlue/5 border border-mfBorder"
                          }`}
                        >
                          {page}
                        </button>
                      )
                    )}
                  </div>

                  <button
                    onClick={() => goToPage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="flex items-center gap-1 px-4 py-2 font-geist text-sm font-medium rounded-xs border border-mfBorder text-textGray hover:text-accentBlue hover:border-accentBlue transition-colors disabled:opacity-40 disabled:pointer-events-none"
                  >
                    {t("pagination.next")}
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center justify-center min-h-[300px]">
              <p className="font-geist text-textGray text-center">
                {t("noResults")}
              </p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
