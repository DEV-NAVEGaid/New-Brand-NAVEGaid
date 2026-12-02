import { Suspense } from "react";
import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import { getTranslations } from "next-intl/server";
import BlogGrid from "./_components/BlogGrid";
import { getPostsForLocale } from "@/lib/data/blog";
import CTA from "@/components/layout/CTA";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.blog" });

  return {
    title: t("title"),
    description: t("description"),
    keywords: [
      "e-commerce blog",
      "Shopify development tips",
      "web design trends",
      "SEO strategies",
      "digital marketing insights",
      "NAVEGaid blog",
    ],
    openGraph: {
      url: `/${locale}/blog`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: t("title"),
      description: t("description"),
      type: "website",
      images: [DEFAULT_OG_IMAGE],
    },
    alternates: {
      canonical: `/${locale}/blog`,
      languages: {
        en: "/en/blog",
        de: "/de/blog",
        "x-default": "/en/blog",
      },
    },
  };
}

export default async function BlogPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.blog" });
  const tPosts = await getTranslations({ locale, namespace: "BlogPage.posts" });
  const blogUrl = `https://www.navegaid.com/${locale}/blog`;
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
        ],
      },
      {
        "@type": "Blog",
        "@id": `${blogUrl}#blog`,
        name: "NAVEGaid Blog",
        description: t("description"),
        url: blogUrl,
        inLanguage: locale,
        publisher: { "@id": "https://www.navegaid.com/#organization" },
        // Same @id as each post page's BlogPosting, so the index and the posts describe the same articles.
        blogPost: getPostsForLocale(locale).map((post) => ({
          "@type": "BlogPosting",
          "@id": `${blogUrl}/${post.slug}#article`,
          url: `${blogUrl}/${post.slug}`,
          headline: tPosts(`${post.slug}.title`),
          datePublished: post.publishedAt,
          dateModified: post.updatedAt ?? post.publishedAt,
          author: { "@type": "Person", name: post.author.name },
        })),
      },
    ],
  };

  return (
    <main className="screen-sections bg-white overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Suspense>
        <BlogGrid />
      </Suspense>
      <CTA />
    </main>
  );
}
