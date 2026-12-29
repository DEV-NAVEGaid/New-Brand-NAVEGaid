"use client";

import { useRef, useEffect } from "react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { Mail } from "lucide-react";
import { Github, Linkedin, Twitter } from "@/components/shared/BrandIcons";
import { gsap } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";

interface TeamMember {
  id: string;
  name: string;
  role: string;
  bio: string;
  image?: string;
  socials: {
    linkedin?: string;
    twitter?: string;
    github?: string;
    email?: string;
  };
}

interface TeamMemberTooltipProps {
  member: TeamMember;
  isOpen: boolean;
  onClose: () => void;
  position: { x: number; y: number };
  containerBounds: DOMRect | null;
}

export default function TeamMemberTooltip({
  member,
  isOpen,
  onClose,
  position,
  containerBounds,
}: TeamMemberTooltipProps) {
  const tA = useTranslations("A11y");
  const tooltipRef = useRef<HTMLDivElement>(null);
  const desktopTooltipRef = useRef<HTMLDivElement>(null);

  // Calculate intelligent positioning for desktop tooltip
  const getTooltipPosition = () => {
    if (!containerBounds) {
      return { left: position.x, top: position.y };
    }

    const tooltipWidth = 320;
    const tooltipHeight = 420; // Approximate height
    const gap = 20;
    const padding = 16;

    let left = position.x + gap;
    let top = position.y - tooltipHeight / 2;

    // Check right overflow
    if (left + tooltipWidth > containerBounds.width - padding) {
      left = position.x - tooltipWidth - gap;
    }

    // Check left overflow (still overflows from left side)
    if (left < padding) {
      // Place it to the right instead
      left = position.x + gap;
      // If still overflows, center it
      if (left + tooltipWidth > containerBounds.width - padding) {
        left = (containerBounds.width - tooltipWidth) / 2;
      }
    }

    // Check top overflow
    if (top < padding) {
      top = padding;
    }

    // Check bottom overflow
    if (top + tooltipHeight > containerBounds.height - padding) {
      top = containerBounds.height - tooltipHeight - padding;
    }

    // Ensure top doesn't go negative
    if (top < padding) {
      top = padding;
    }

    return { left, top };
  };

  const tooltipPosition = getTooltipPosition();

  // Close on ESC key (for keyboard navigation)
  useEffect(() => {
    if (!isOpen) return;

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [isOpen, onClose]);

  // Focus management
  useEffect(() => {
    if (isOpen && tooltipRef.current) {
      tooltipRef.current.focus();
    }
  }, [isOpen]);

  // Entrance animation
  useGSAP(
    () => {
      if (!isOpen || !tooltipRef.current) return;

      const tl = gsap.timeline();

      tl.fromTo(
        tooltipRef.current,
        {
          scale: 0.85,
          opacity: 0,
          y: 20,
        },
        {
          scale: 1,
          opacity: 1,
          y: 0,
          duration: 0.4,
          ease: "power3.out",
        }
      );

      // Animate children for stagger effect
      const elements = tooltipRef.current.querySelectorAll(
        ".tooltip-content > *"
      );
      if (elements.length > 0) {
        tl.fromTo(
          elements,
          {
            opacity: 0,
            y: 10,
          },
          {
            opacity: 1,
            y: 0,
            duration: 0.3,
            stagger: 0.05,
            ease: "power2.out",
          },
          "-=0.25"
        );
      }
    },
    { dependencies: [isOpen, member.id] }
  );

  if (!isOpen) return null;

  return (
    <>
      {/* Desktop Tooltip */}
      <div
        ref={desktopTooltipRef}
        className="hidden lg:block absolute z-50"
        style={{
          left: `${tooltipPosition.left}px`,
          top: `${tooltipPosition.top}px`,
        }}
      >
        <div
          ref={tooltipRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-name"
          aria-describedby="member-bio"
          tabIndex={-1}
          className="bg-white rounded-xs border-2 border-borderGray shadow-2xl p-6 w-80 relative tooltip-content"
        >
          {/* Member Image */}
          <div className="mb-4">
            <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-borderGray mx-auto shadow-md">
              {member.image && (
                <Image
                  src={member.image}
                  alt={member.name}
                  width={80}
                  height={80}
                  className="object-cover w-full h-full"
                />
              )}
            </div>
          </div>

          {/* Member Info */}
          <div className="text-center mb-4">
            <h3
              id="member-name"
              className="font-bold text-xl text-gray-900 mb-1"
            >
              {member.name}
            </h3>
            <p className="text-accentBlue font-medium text-sm">{member.role}</p>
          </div>

          {/* Bio */}
          <p
            id="member-bio"
            className="text-textGray text-sm leading-relaxed mb-4"
          >
            {member.bio}
          </p>

          {/* Social Links */}
          <div className="flex justify-center gap-3">
            {member.socials.linkedin && (
              <a
                href={member.socials.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-400 hover:text-bgDark transition-colors"
                aria-label={tA("linkedin", { name: member.name })}
              >
                <Linkedin className="w-5 h-5" />
              </a>
            )}
            {member.socials.twitter && (
              <a
                href={member.socials.twitter}
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-400 hover:text-bgDark transition-colors"
                aria-label={tA("twitter", { name: member.name })}
              >
                <Twitter className="w-5 h-5" />
              </a>
            )}
            {member.socials.github && (
              <a
                href={member.socials.github}
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-400 hover:text-bgDark transition-colors"
                aria-label={tA("github", { name: member.name })}
              >
                <Github className="w-5 h-5" />
              </a>
            )}
            {member.socials.email && (
              <a
                href={`mailto:${member.socials.email}`}
                className="text-gray-400 hover:text-bgDark transition-colors"
                aria-label={tA("emailMember", { name: member.name })}
              >
                <Mail className="w-5 h-5" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Bottom Sheet */}
      <div className="lg:hidden fixed inset-0 z-50 flex items-end">
        {/* Backdrop */}
        <div
          className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
          onClick={onClose}
          aria-label={tA("closeMemberProfile")}
        />

        {/* Bottom Sheet */}
        <div
          ref={tooltipRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-name-mobile"
          aria-describedby="member-bio-mobile"
          tabIndex={-1}
          className="relative bg-white rounded-t-xs shadow-2xl p-6 sm:p-8 w-full max-h-[85vh] overflow-y-auto tooltip-content safe-area-bottom"
        >
          {/* Drag Indicator */}
          <div className="flex justify-center mb-4">
            <div className="w-12 h-1.5 bg-gray-300 rounded-full" />
          </div>

          {/* Member Image */}
          <div className="mb-6">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border-2 border-borderGray mx-auto shadow-lg">
              {member.image && (
                <Image
                  src={member.image}
                  alt={member.name}
                  width={96}
                  height={96}
                  className="object-cover w-full h-full"
                />
              )}
            </div>
          </div>

          {/* Member Info */}
          <div className="text-center mb-5">
            <h3
              id="member-name-mobile"
              className="font-bold text-xl sm:text-2xl text-gray-900 mb-2"
            >
              {member.name}
            </h3>
            <p className="text-accentBlue font-semibold text-sm sm:text-base">
              {member.role}
            </p>
          </div>

          {/* Bio */}
          <p
            id="member-bio-mobile"
            className="text-textGray text-sm sm:text-base leading-relaxed mb-6 text-center max-w-md mx-auto sm:leading-6"
          >
            {member.bio}
          </p>

          {/* Social Links */}
          <div className="flex justify-center gap-5 sm:gap-6">
            {member.socials.linkedin && (
              <a
                href={member.socials.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-400 hover:text-accentBlue active:text-accentBlue transition-colors p-2 rounded-full hover:bg-gray-100 active:bg-gray-100"
                aria-label={tA("linkedin", { name: member.name })}
              >
                <Linkedin className="w-6 h-6 sm:w-7 sm:h-7" />
              </a>
            )}
            {member.socials.twitter && (
              <a
                href={member.socials.twitter}
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-400 hover:text-accentBlue active:text-accentBlue transition-colors p-2 rounded-full hover:bg-gray-100 active:bg-gray-100"
                aria-label={tA("twitter", { name: member.name })}
              >
                <Twitter className="w-6 h-6 sm:w-7 sm:h-7" />
              </a>
            )}
            {member.socials.github && (
              <a
                href={member.socials.github}
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-400 hover:text-accentBlue active:text-accentBlue transition-colors p-2 rounded-full hover:bg-gray-100 active:bg-gray-100"
                aria-label={tA("github", { name: member.name })}
              >
                <Github className="w-6 h-6 sm:w-7 sm:h-7" />
              </a>
            )}
            {member.socials.email && (
              <a
                href={`mailto:${member.socials.email}`}
                className="text-gray-400 hover:text-accentBlue active:text-accentBlue transition-colors p-2 rounded-full hover:bg-gray-100 active:bg-gray-100"
                aria-label={tA("emailMember", { name: member.name })}
              >
                <Mail className="w-6 h-6 sm:w-7 sm:h-7" />
              </a>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
