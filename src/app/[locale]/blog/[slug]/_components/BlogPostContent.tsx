import { useTranslations } from "next-intl";
import { parseMarkdownContent } from "@/lib/utils/parseMarkdown";
import { extractHeadings } from "@/lib/utils/extractHeadings";
import TableOfContents from "./TableOfContents";
import BlogPostAuthor from "./BlogPostAuthor";
import ScannerEmbed from "./ScannerEmbed";
import type { BlogPost } from "@/lib/data/blog";

interface BlogPostContentProps {
  post: BlogPost;
}

export default function BlogPostContent({ post }: BlogPostContentProps) {
  const t = useTranslations("BlogPage");

  const content = t(`posts.${post.slug}.content`);
  const hasToC = extractHeadings(content).length >= 2;

  // Server-rendered and static: article text shouldn't fade in while someone is reading it.
  // xl: contents rail | 44rem article | empty column, so the text stays centred under the title.
  return (
    <section id="article-content" className="bg-white py-14 sm:py-20">
      <div className="mx-auto grid w-full max-w-336 grid-cols-1 px-3 sm:px-6 xl:grid-cols-[minmax(0,1fr)_44rem_minmax(0,1fr)] xl:gap-x-12">
        {hasToC && (
          <aside className="hidden xl:block">
            <TableOfContents variant="desktop" />
          </aside>
        )}

        <div className="mx-auto w-full max-w-176 min-w-0 xl:col-start-2">
          {hasToC && <TableOfContents variant="mobile" />}

          <article>
            {parseMarkdownContent(content, { scanner: <ScannerEmbed /> }).map((block, index) => (
              <div key={index} className="blog-content-block">
                {block}
              </div>
            ))}
          </article>

          <BlogPostAuthor post={post} />
        </div>
      </div>
    </section>
  );
}
