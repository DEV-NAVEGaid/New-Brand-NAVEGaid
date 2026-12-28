import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/IntentLink";
import { cn } from "@/lib/utils/cn";

interface PillCtaProps {
  href: string;
  children: ReactNode;
  className?: string;
  size?: "sm" | "md";
  full?: boolean;
  onClick?: () => void;
}

/** Blue label tile joined directly to its arrow tile; both share the same corner radius. */
export default function PillCta({
  href,
  children,
  className,
  size = "md",
  full = false,
  onClick,
}: PillCtaProps) {
  const sm = size === "sm";

  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "group inline-flex items-stretch focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accentBlue",
        full && "w-full",
        className,
      )}
    >
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-[18px] bg-accentBlue px-6 font-outfit text-white transition-colors duration-300 group-hover:bg-blue-600",
          sm ? "h-11 text-sm" : "h-12 text-base sm:h-14 sm:rounded-[22px] sm:px-8 sm:text-lg",
          full && "flex-1",
        )}
      >
        {children}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "grid shrink-0 place-items-center rounded-[18px] bg-accentBlue text-white transition-colors duration-300 group-hover:bg-blue-600",
          sm ? "size-11" : "size-12 sm:size-14 sm:rounded-[22px]",
        )}
      >
        <ArrowUpRight
          className={cn(
            "transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5",
            sm ? "size-5" : "size-5 sm:size-6",
          )}
        />
      </span>
    </Link>
  );
}
