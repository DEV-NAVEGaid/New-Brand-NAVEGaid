import Image from "next/image";
import type { BlogAuthor } from "@/lib/data/blog";

interface AuthorAvatarProps {
  author: BlogAuthor;
  sizes: string;
  loading?: "eager" | "lazy";
  /** Decorative next to the visible name; the author box passes the name instead. */
  alt?: string;
  /** Text size for the initials shown when the author has no photo yet. */
  initialsClassName?: string;
}

/** Author photo for a parent with `relative` + fixed size, or their initials until a photo exists. */
export function AuthorAvatar({ author, sizes, loading, alt = "", initialsClassName = "text-xs" }: AuthorAvatarProps) {
  if (author.avatar) {
    return <Image src={author.avatar} alt={alt} fill sizes={sizes} className="object-cover" loading={loading} />;
  }

  const initials = author.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2);

  return (
    <span
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className={`absolute inset-0 grid place-items-center bg-accentBlue font-outfit font-light text-white ${initialsClassName}`}
    >
      {initials}
    </span>
  );
}
