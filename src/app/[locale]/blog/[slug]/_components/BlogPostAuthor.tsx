import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import type { BlogPost } from "@/lib/data/blog";
import { AuthorAvatar } from "../../_components/AuthorAvatar";

interface BlogPostAuthorProps {
  post: BlogPost;
}

/** Author card closing the article, in the article column. */
export default function BlogPostAuthor({ post }: BlogPostAuthorProps) {
  const t = useTranslations("BlogPost");
  const locale = useLocale();
  const role = locale === "de" ? (post.author.roleDe ?? post.author.role) : post.author.role;
  const bio = locale === "de" ? (post.author.bioDe ?? post.author.bio) : post.author.bio;

  return (
    <aside className="mt-16 flex flex-col gap-5 rounded-xs bg-gray-50 p-6 sm:flex-row sm:items-start sm:p-8">
      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xs">
        <AuthorAvatar author={post.author} sizes="64px" alt={post.author.name} initialsClassName="text-xl" />
      </div>
      <div>
        <p className="mb-2 font-geist-mono text-xs uppercase tracking-[0.12em] text-textGray">
          {t("aboutAuthor")}
        </p>
        {/* Links to the team page, the same URL the BlogPosting schema gives as the author's */}
        <h2 className="font-outfit text-xl font-normal tracking-[-0.01em] text-bgDark">
          <Link href="/about" className="transition-colors hover:text-accentBlue">
            {post.author.name}
          </Link>
        </h2>
        {role && (
          <p className="mt-0.5 font-geist text-sm text-textGray">{role}</p>
        )}
        {bio && (
          <p className="mt-3 font-geist text-sm leading-relaxed text-textGray">{bio}</p>
        )}
      </div>
    </aside>
  );
}
