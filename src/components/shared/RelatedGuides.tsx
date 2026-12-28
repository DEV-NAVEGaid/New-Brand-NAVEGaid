import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { getPostBySlug, type BlogPost } from "@/lib/data/blog";
import BlogCard from "@/app/[locale]/blog/_components/BlogCard";
import ReadCursor from "@/app/[locale]/blog/_components/ReadCursor";

interface RelatedGuidesProps {
  slugs: string[];
  /** Opt out of the full-viewport height that `screen-sections` pages give their sections. */
  compact?: boolean;
}

type BlogMessages = { posts: Record<string, Record<string, string>> } & Record<string, unknown>;

/** Links a service page to its supporting blog posts so they aren't link dead ends. */
export async function RelatedGuides({ slugs, compact = false }: RelatedGuidesProps) {
  const t = await getTranslations("BlogPost");
  const posts = slugs
    .map(getPostBySlug)
    .filter((post): post is BlogPost => post !== undefined);

  if (posts.length === 0) return null;

  // BlogCard reads BlogPage, which the site-wide provider leaves out (src/i18n/client-messages.ts).
  // Give the cards their own entries only: labels plus title and excerpt, not the article bodies.
  const blog = ((await getMessages()) as unknown as { BlogPage: BlogMessages }).BlogPage;
  const cardMessages = {
    BlogPage: {
      ...blog,
      posts: Object.fromEntries(
        posts.map((post) => [
          post.slug,
          Object.fromEntries(Object.entries(blog.posts[post.slug] ?? {}).filter(([key]) => key !== "content")),
        ]),
      ),
    },
  };

  return (
    <section className="bg-white py-14 md:py-20" data-screen={compact ? "auto" : undefined}>
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <h2 className="section-title text-titleInk text-center mb-12">
          {t("relatedArticles")}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <NextIntlClientProvider messages={cardMessages}>
            <ReadCursor />
            {posts.map((post) => (
              <BlogCard key={post.slug} post={post} />
            ))}
          </NextIntlClientProvider>
        </div>
      </div>
    </section>
  );
}
