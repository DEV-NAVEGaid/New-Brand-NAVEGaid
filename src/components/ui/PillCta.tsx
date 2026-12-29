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
  /** White instead of dark, for dark backgrounds. */
  inverse?: boolean;
  onClick?: () => void;
}

/** Dark label tile joined directly to its arrow tile, with the same corners as every other button. */
export default function PillCta({
  href,
  children,
  className,
  size = "md",
  full = false,
  inverse = false,
  onClick,
}: PillCtaProps) {
  const sm = size === "sm";
  const tone = inverse
    ? "bg-white text-bgDark group-hover:bg-white/85"
    : "bg-bgDark text-white group-hover:bg-bgDark/85";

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
          "inline-flex items-center justify-center rounded-l-xs font-outfit whitespace-nowrap transition-colors duration-300",
          tone,
          full ? "pl-3" : "px-6",
          sm ? "h-11 text-sm" : "h-12 text-base sm:h-14 sm:px-8 sm:text-lg",
          full && "flex-1",
        )}
      >
        {children}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "grid shrink-0 place-items-center rounded-r-xs transition-colors duration-300",
          tone,
          sm ? "size-11" : "size-12 sm:size-14",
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
