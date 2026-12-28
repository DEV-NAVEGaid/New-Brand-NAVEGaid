import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { getPostsForLocale } from "@/lib/data/blog";
import { extractFaq } from "@/lib/utils/extractHeadings";
import BlogPostHero from "./_components/BlogPostHero";
import BlogPostContent from "./_components/BlogPostContent";
import BlogNextStep from "./_components/BlogNextStep";
import RelatedPosts from "./_components/RelatedPosts";
import ReadingProgressBar from "./_components/ReadingProgressBar";
import ScrollToTop from "./_components/ScrollToTop";
import CTA from "@/components/layout/CTA";
import { ogImage } from "@/lib/constants";
import { NEXT_STEP } from "@/lib/data/services";

export function generateStaticParams({ params }: { params: { locale: string } }) {
  return getPostsForLocale(params.locale).map((post) => ({ slug: post.slug }));
}

/** The post, only if it is translated into this locale. */
function getPost(locale: string, slug: string) {
  return getPostsForLocale(locale).find((post) => post.slug === slug);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const post = getPost(locale, slug);
  if (!post) return {};

  const t = await getTranslations({ locale, namespace: "BlogPage" });
  // Search snippets and social cards share the length-capped meta description;
  // the longer excerpt stays for the on-page blog cards.
  const description = t.has(`posts.${slug}.metaDescription`)
    ? t(`posts.${slug}.metaDescription`)
    : t(`posts.${slug}.excerpt`);

  return {
    title: t.has(`posts.${slug}.metaTitle`)
      ? t(`posts.${slug}.metaTitle`)
      : t(`posts.${slug}.title`),
    description,
    openGraph: {
      url: `/${locale}/blog/${slug}`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: t(`posts.${slug}.title`),
      description,
      type: "article",
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt ?? post.publishedAt,
      images: [post.coverImage ? { url: post.coverImage, alt: t(`posts.${slug}.title`) } : ogImage(locale)],
    },
    alternates: {
      canonical: `/${locale}/blog/${slug}`,
      languages: {
        ...Object.fromEntries(
          (post.locales ?? ["en", "de"]).map((l) => [l, `/${l}/blog/${slug}`])
        ),
        "x-default": `/en/blog/${slug}`,
      },
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const post = getPost(locale, slug);

  if (!post) notFound();

  const t = await getTranslations({ locale, namespace: "BlogPage" });
  const title = t(`posts.${slug}.title`);
  const description = t(`posts.${slug}.excerpt`);
  const url = `https://www.navegaid.com/${locale}/blog/${slug}`;
  const faq = extractFaq(t(`posts.${slug}.content`));

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: locale === "de" ? "Startseite" : "Home",
            item: `https://www.navegaid.com/${locale}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Blog",
            item: `https://www.navegaid.com/${locale}/blog`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: title,
            item: url,
          },
        ],
      },
      {
        "@type": "BlogPosting",
        "@id": `${url}#article`,
        url,
        headline: title,
        description,
        inLanguage: locale,
        image: `https://www.navegaid.com${post.coverImage || "/navegaid-shopify-plus-team-meeting.jpg"}`,
        datePublished: post.publishedAt,
        dateModified: post.updatedAt ?? post.publishedAt,
        author: {
          "@type": "Person",
          name: post.author.name,
          jobTitle: locale === "de" ? (post.author.roleDe ?? post.author.role) : post.author.role,
          url: `https://www.navegaid.com/${locale}/about`,
          worksFor: { "@type": "Organization", name: "NAVEGaid" },
        },
        // Points at the full Organization entity declared once in the root layout.
        publisher: { "@id": "https://www.navegaid.com/#organization" },
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": url,
        },
        timeRequired: `PT${post.readTime}M`,
        isPartOf: {
          "@type": "Blog",
          "@id": `https://www.navegaid.com/${locale}/blog#blog`,
          name: "NAVEGaid Blog",
          url: `https://www.navegaid.com/${locale}/blog`,
        },
        ...(post.seo && {
          articleSection: post.seo.articleSection,
          keywords: post.seo.keywords,
          wordCount: post.seo.wordCount,
          about: post.seo.about.map((name) => ({
            "@type": "Thing",
            name,
          })),
          ...(post.seo.mentions && {
            mentions: post.seo.mentions.map((m) => ({
              "@type": m.type,
              name: m.name,
              ...(m.url ? { url: m.url } : {}),
            })),
          }),
        }),
      },
      ...(faq.length > 0
        ? [
            {
              "@type": "FAQPage",
              "@id": `${url}#faq`,
              mainEntity: faq.map(({ question, answer }) => ({
                "@type": "Question",
                name: question,
                acceptedAnswer: { "@type": "Answer", text: answer },
              })),
            },
          ]
        : []),
    ],
  };

  return (
    <main className="bg-white">
      <ReadingProgressBar />
      <ScrollToTop />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <BlogPostHero post={post} />
      <BlogPostContent post={post} />
      {NEXT_STEP[slug] && <BlogNextStep {...NEXT_STEP[slug]} />}
      <RelatedPosts currentSlug={slug} />
      <CTA />
    </main>
  );
}
