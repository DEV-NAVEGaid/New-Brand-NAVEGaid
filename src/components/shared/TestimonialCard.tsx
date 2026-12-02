import React from "react";
import Image from "next/image";

export interface TestimonialCardProps {
  quote: string;
  authorName: string;
  authorRole: string;
  authorInitials: string;
  avatarImage?: string;
  logo?: string;
  logoBg?: string;
  rating?: number;
}

export const TestimonialCard = ({
  quote,
  authorName,
  authorRole,
  authorInitials,
  avatarImage,
  logo,
  logoBg,
}: TestimonialCardProps) => {
  return (
    <article className="w-full rounded-xs lg:rounded-xs flex flex-col items-start gap-4 p-6 sm:p-8 bg-white border border-solid border-[#E5E7EB] hover:shadow-lg transition-shadow duration-300">
      {/* Quote */}
      <blockquote className="font-geist text-base sm:text-lg leading-relaxed font-medium text-ops-ink sm:leading-7">
        {quote.length > 300 ? `${quote.slice(0, 300)}...` : quote}
      </blockquote>

      {/* Author Section */}
      <footer className="flex items-center gap-3 w-full mt-2">
        {/* Avatar with Image or Initials Fallback */}
        {/* Avatar with Image or Initials Fallback */}
        <div
          className="relative w-10 h-10 sm:w-[43px] sm:h-[43px] rounded-full overflow-hidden shrink-0 border border-bgDark flex items-center justify-center p-1.5"
          style={{ backgroundColor: logoBg || "#0d1f1f" }}
        >
          {logo ? (
            <div className="relative w-full h-full">
              <Image
                src={logo}
                alt={`${authorRole} logo`}
                fill
                sizes="32px"
                className="object-contain"
              />
            </div>
          ) : avatarImage ? (
            <div className="absolute inset-0">
              <Image
                src={avatarImage}
                alt=""
                fill
                sizes="43px"
                className="object-cover"
              />
            </div>
          ) : (
            <div className="absolute inset-0 bg-[#4270EC] flex items-center justify-center">
              <span className="font-geist font-bold text-white text-sm">
                {authorInitials}
              </span>
            </div>
          )}
        </div>

        {/* Name & Role */}
        <div className="flex flex-col gap-0.5 flex-1">
          <cite className="font-geist font-bold text-ops-ink text-sm sm:text-base not-italic">
            {authorName}
          </cite>
          <span className="font-geist font-medium text-[#52525B] text-xs sm:text-sm">
            {authorRole}
          </span>
        </div>
      </footer>
    </article>
  );
};
