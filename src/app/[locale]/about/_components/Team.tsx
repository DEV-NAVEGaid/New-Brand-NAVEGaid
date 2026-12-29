"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import Image from "next/image";
import { useInView } from "react-intersection-observer";
import useEmblaCarousel from "embla-carousel-react";
import { cn } from "@/lib/utils/cn";
import { loadGSAP } from "@/lib/utils/lazy-gsap";
import { usePerformanceMode } from "@/lib/hooks/usePerformanceMode";
import TeamMemberTooltip from "./TeamMemberTooltip";
import { useTranslations } from "next-intl";
import { Mail } from "lucide-react";
import { Github, Linkedin, Twitter } from "@/components/shared/BrandIcons";

// --- Types ---
interface TeamMember {
  id: string;
  name: string;
  role: string;
  bio: string;
  /** Left out when there is no photo yet: the initial is shown instead. */
  image?: string;
  socials: {
    linkedin?: string;
    twitter?: string;
    github?: string;
    email?: string;
  };
  /** Position in the group photo; left out for people who are not in it. */
  hotspot?: {
    x: number; // Percentage from left (0-100)
    y: number; // Percentage from top (0-100)
  };
}

// --- Data ---
const teamMembers: TeamMember[] = [
  {
    id: "member-1",
    name: "Henry",
    role: "ceoFounder",
    bio: "henry",
    image: "/Pictures/team-photos/navegaid-ceo-founder-henry-profile.webp",
    socials: {
      linkedin: "https://www.linkedin.com/in/henrydang91/",
    },
    hotspot: { x: 51, y: 50 },
  },
  {
    id: "member-3",
    name: "Sofi",
    role: "clientSuccessManager",
    bio: "sofiyah",
    image: "/Pictures/team-photos/navegaid-client-success-manager-sofiyah.webp",
    socials: {
      linkedin: "https://www.linkedin.com/in/shofiyah-nibras/",
    },
    hotspot: { x: 60, y: 51 },
  },
  {
    id: "member-2",
    name: "Meidian",
    role: "projectAppManager",
    bio: "meidian",
    image: "/Pictures/team-photos/navegaid-project-app-manager-meidian.webp",
    socials: {
      linkedin: "https://www.linkedin.com/in/meidiansaputra/",
    },
    hotspot: { x: 41, y: 50 },
  },
  {
    id: "member-5",
    name: "Anindya",
    role: "developer",
    bio: "anindya",
    image: "/Pictures/team-photos/navegaid-developer-anindya-profile.webp",
    socials: {
      linkedin: "https://www.linkedin.com/in/anindyashf/",
    },
    hotspot: { x: 15, y: 73 },
  },
  {
    id: "member-4",
    name: "Auzan",
    role: "developer",
    bio: "auzan",
    image: "/Pictures/team-photos/navegaid-developer-auzan-profile.webp",
    socials: {
      linkedin: "https://www.linkedin.com/in/auzan-putra-siregar/",
      github: "https://github.com/AuZanPs",
    },
    hotspot: { x: 74, y: 66 },
  },
  {
    id: "member-6",
    name: "Serena",
    role: "marketingSpecialist",
    bio: "serena",
    image: "/Pictures/team-photos/navegaid-marketing-specialist-serena.webp",
    socials: {},
    hotspot: { x: 88, y: 73 },
  },
  {
    id: "member-7",
    name: "Alfionina",
    role: "uiUxDesigner",
    bio: "alfionina",
    image: "/Pictures/team-photos/navegaid-ui-ux-designer-alfionina.webp",
    socials: {},
    hotspot: { x: 26, y: 67 },
  },
  {
    id: "member-8",
    name: "Michael",
    role: "backendDeveloper",
    bio: "michael",
    image: "/Pictures/team-photos/navegaid-michael-florentio-profile.webp",
    socials: {},
  },
  {
    id: "member-9",
    name: "Faiz",
    role: "frontendDeveloper",
    bio: "faiz",
    image: "/Pictures/team-photos/navegaid-developer-faiz-profile.webp",
    socials: {},
  },
];

const inPhoto = teamMembers.filter((m) => m.hotspot);
const notInPhoto = teamMembers.filter((m) => !m.hotspot);

function Portrait({ member, sizes }: { member: TeamMember; sizes: string }) {
  if (member.image) {
    return <Image src={member.image} alt={member.name} fill className="object-cover" sizes={sizes} />;
  }
  return (
    <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-bgDark font-outfit text-5xl font-light text-white">
      {member.name[0]}
    </span>
  );
}

// Find Henry's index for carousel starting position
const HENRY_INDEX = teamMembers.findIndex((m) => m.name === "Henry");

/** variant="hero": the hotspot photo alone, used as the About page hero image. */
export default function Team({ variant = "section" }: { variant?: "section" | "hero" }) {
  const isHero = variant === "hero";
  const t = useTranslations("AboutPage.team");
  const tA = useTranslations("A11y");
  const isLiteMode = usePerformanceMode();
  // Hotspot states
  const [activeHotspot, setActiveHotspot] = useState<string | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });
  const [containerBounds, setContainerBounds] = useState<DOMRect | null>(null);

  // Embla Carousel
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: true,
    align: "center",
    startIndex: HENRY_INDEX,
    skipSnaps: false,
    dragFree: false,
    containScroll: false,
  });

  const [selectedIndex, setSelectedIndex] = useState(HENRY_INDEX);

  // Refs
  const sectionRef = useRef<HTMLElement>(null);
  const imageRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  const hotspotsRef = useRef<HTMLDivElement>(null);
  const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const activeMemberRaw = teamMembers.find((m) => m.id === activeHotspot);
  const activeMember = activeMemberRaw
    ? {
        ...activeMemberRaw,
        role: t(`roles.${activeMemberRaw.role}`),
        bio: t(`hotspot.members.${activeMemberRaw.bio}.bio`),
      }
    : undefined;

  // Embla carousel callbacks
  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;

    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);

    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi, onSelect]);

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  // Hotspot handlers
  const handleHotspotHover = (member: TeamMember) => {
    if (!imageRef.current || !member.hotspot) return;

    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }

    const rect = imageRef.current.getBoundingClientRect();
    const x = (member.hotspot.x / 100) * rect.width;
    const y = (member.hotspot.y / 100) * rect.height;

    setTooltipPosition({ x, y });
    setContainerBounds(rect);
    setActiveHotspot(member.id);
  };

  const handleHotspotLeave = () => {
    closeTimeoutRef.current = setTimeout(() => {
      setActiveHotspot(null);
    }, 150);
  };

  const handleTooltipHover = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  };

  const handleTooltipLeave = () => {
    setActiveHotspot(null);
  };

  const handleHotspotKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    member: TeamMember,
  ) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();

      if (!imageRef.current || !member.hotspot) return;

      const rect = imageRef.current.getBoundingClientRect();
      const x = (member.hotspot.x / 100) * rect.width;
      const y = (member.hotspot.y / 100) * rect.height;

      setTooltipPosition({ x, y });
      setContainerBounds(rect);
      setActiveHotspot(activeHotspot === member.id ? null : member.id);
    } else if (e.key === "Escape") {
      setActiveHotspot(null);
    }
  };

  // Update container bounds on resize
  useEffect(() => {
    const updateBounds = () => {
      if (imageRef.current) {
        setContainerBounds(imageRef.current.getBoundingClientRect());
      }
    };

    window.addEventListener("resize", updateBounds);
    return () => window.removeEventListener("resize", updateBounds);
  }, []);

  const { ref: inViewRef, inView } = useInView({
    threshold: 0.1,
    triggerOnce: true,
  });

  // Section entrance animations
  useEffect(() => {
    if (!inView || !titleRef.current) return;

    loadGSAP().then(({ gsap }) => {
      const tl = gsap.timeline();

      tl.from(titleRef.current, {
        y: 100,
        opacity: 0,
        duration: 1,
        ease: "power3.out",
      }).from(
        subtitleRef.current,
        {
          y: 50,
          opacity: 0,
          duration: 1,
          ease: "power3.out",
        },
        "-=0.6",
      );
      // Removed imageRef animation since it's commented out
    });
  }, [inView]);

  // Hotspot pulse animations
  useEffect(() => {
    if (!hotspotsRef.current) return;

    loadGSAP().then(({ gsap }) => {
      const hotspots = hotspotsRef.current!.querySelectorAll(
        ".team-hotspot > div:first-child",
      );

      hotspots.forEach((hotspot) => {
        if (isLiteMode) {
          // One-shot scroll-triggered entrance — no continuous loop
          gsap.fromTo(
            hotspot,
            { scale: 0.8, opacity: 0.5 },
            {
              scale: 1,
              opacity: 1,
              duration: 0.6,
              ease: "back.out(1.7)",
              scrollTrigger: {
                trigger: hotspot,
                start: "top 85%",
              },
            },
          );
        } else {
          gsap.to(hotspot, {
            scale: 1.3,
            opacity: 0.7,
            duration: 1.5,
            repeat: -1,
            yoyo: true,
            ease: "power1.inOut",
          });
        }
      });
    });
  }, [isLiteMode]);

  return (
    <section
      ref={(node) => {
        sectionRef.current = node;
        inViewRef(node);
      }}
      className={cn(
        "bg-white text-black px-page-9",
        isHero ? "pb-6" : "py-10 sm:py-12 md:py-14 lg:py-16",
      )}
    >
      <div className="max-w-[1440px] mx-auto w-full">
        {/* Header */}
        {!isHero && (
        <div className="mb-10 sm:mb-12 md:mb-16 lg:mb-20 text-center">
          <h2
            ref={titleRef}
            className="section-title tracking-tight text-titleInk mb-4 sm:mb-5 md:mb-6 px-2"
          >
            {t("hotspot.title")}
          </h2>
          <p
            ref={subtitleRef}
            className="text-sm sm:text-base md:text-lg lg:text-xl leading-relaxed font-medium text-black/80 max-w-[631px] mx-auto px-4 sm:leading-6 md:leading-7 lg:leading-7"
          >
            {t("hotspot.subtitle")}
          </p>
        </div>
        )}

        {/* Desktop: Hotspot Version (lg and up) */}
        <div className="hidden lg:block">
          <div
            ref={imageRef}
            className="relative aspect-video overflow-hidden rounded-xs shadow-2xl"
          >
            <Image
              src="/Pictures/navegaid-ecommerce-web-development-team.webp"
              alt={t("photoAlt")}
              fill
              className="object-cover"
              sizes="(max-width: 1440px) 100vw, 1440px"
              priority={isHero}
            />

            <div ref={hotspotsRef} className="absolute inset-0">
              {inPhoto.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onMouseEnter={() => handleHotspotHover(member)}
                  onMouseLeave={handleHotspotLeave}
                  onKeyDown={(e) => handleHotspotKeyDown(e, member)}
                  className="team-hotspot absolute group cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-accentBlue focus:ring-offset-2 rounded-full"
                  style={{
                    left: `${member.hotspot?.x}%`,
                    top: `${member.hotspot?.y}%`,
                    transform: "translate(-50%, -50%)",
                  }}
                  aria-label={tA("viewProfile", {
                    name: member.name,
                    role: t(`roles.${member.role}`),
                  })}
                  aria-expanded={activeHotspot === member.id}
                  tabIndex={0}
                >
                  <div
                    className={`
                      w-4 h-4 rounded-full border-2 border-white
                      bg-accentBlue shadow-lg transition-all duration-300
                      ${
                        activeHotspot === member.id
                          ? "scale-[2] ring-4 ring-accentBlue/40 shadow-accentBlue/80"
                          : "group-hover:scale-[1.6] group-hover:ring-2 group-hover:ring-accentBlue/20"
                      }
                    `}
                  />
                  <div className="absolute inset-0 -m-2" />
                </button>
              ))}
            </div>

            {activeMember && (
              <div
                onMouseEnter={handleTooltipHover}
                onMouseLeave={handleTooltipLeave}
              >
                <TeamMemberTooltip
                  member={activeMember}
                  isOpen={activeHotspot !== null}
                  onClose={handleTooltipLeave}
                  position={tooltipPosition}
                  containerBounds={containerBounds}
                />
              </div>
            )}
          </div>

          {/* People who are not in the group photo */}
          <div className="mt-8">
            <p className="font-geist text-sm text-black/65">{t("alsoOnTeam")}</p>
            <ul className="mt-4 grid grid-cols-2 gap-6">
              {notInPhoto.map((member) => (
                <li key={member.id} className="flex items-center gap-5">
                  <span className="relative block size-24 shrink-0 overflow-hidden rounded-xs bg-slate-100">
                    <Portrait member={member} sizes="96px" />
                  </span>
                  <span className="block">
                    <span className="block font-outfit text-xl text-titleInk">{member.name}</span>
                    <span className="block font-geist text-sm text-accentBlue">{t(`roles.${member.role}`)}</span>
                    <span className="mt-1 block font-geist text-sm text-black/65">
                      {t(`hotspot.members.${member.bio}.bio`)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Carousel Version (Mobile/Tablet only) */}
        <div className="lg:hidden">
          <div className="relative">
            {/* Navigation Buttons */}
            <button
              onClick={scrollPrev}
              className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/90 shadow-lg flex items-center justify-center hover:bg-white hover:scale-110 transition-all duration-200"
              aria-label={tA("previousTeamMember")}
            >
              <svg
                className="w-5 h-5 sm:w-6 sm:h-6 text-slate-700"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
            </button>
            <button
              onClick={scrollNext}
              className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/90 shadow-lg flex items-center justify-center hover:bg-white hover:scale-110 transition-all duration-200"
              aria-label={tA("nextTeamMember")}
            >
              <svg
                className="w-5 h-5 sm:w-6 sm:h-6 text-slate-700"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </button>

            {/* Embla Viewport */}
            <div ref={emblaRef} className="overflow-visible">
              <div className="flex touch-pan-y">
                {teamMembers.map((member, index) => {
                  const isSelected = index === selectedIndex;

                  // Calculate offset from selected for styling
                  const totalItems = teamMembers.length;
                  let offset = index - selectedIndex;
                  if (offset > totalItems / 2) offset -= totalItems;
                  if (offset < -totalItems / 2) offset += totalItems;

                  const isAdjacent = Math.abs(offset) === 1;

                  return (
                    <div
                      key={member.id}
                      className="shrink-0 grow-0 basis-[70%] sm:basis-[50%] md:basis-[40%] min-w-0 px-3 sm:px-4"
                    >
                      <div
                        className={cn(
                          "transition-opacity duration-300 ease-out",
                          isSelected
                            ? "opacity-100"
                            : isAdjacent
                              ? "opacity-50"
                              : "opacity-25",
                        )}
                      >
                        {/* Card */}
                        <div className="bg-white border-2 border-slate-200 rounded-xs overflow-hidden shadow-xl mx-auto max-w-[280px] sm:max-w-[320px] md:max-w-[360px]">
                          {/* Avatar Image */}
                          <div className="aspect-3/4 relative bg-slate-100">
                            <Portrait
                              member={member}
                              sizes="(max-width: 640px) 280px, (max-width: 768px) 320px, 360px"
                            />
                          </div>

                          {/* Info - Always visible */}
                          <div className="text-center p-4 sm:p-5 flex flex-col items-center">
                            <h3 className="font-semibold text-lg sm:text-xl text-slate-900 mb-1">
                              {member.name}
                            </h3>
                            <p className="text-sm sm:text-base text-accentBlue font-medium mb-3">
                              {t(`roles.${member.role}`)}
                            </p>

                            <p className="text-sm text-slate-600 mb-4 leading-relaxed max-w-[240px]">
                              {t(`hotspot.members.${member.bio}.bio`)}
                            </p>

                            <div className="flex gap-3 justify-center">
                              {member.socials.linkedin && (
                                <a
                                  href={member.socials.linkedin}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-slate-400 hover:text-accentBlue transition-colors"
                                  aria-label={tA("linkedin", { name: member.name })}
                                >
                                  <Linkedin size={18} />
                                </a>
                              )}
                              {member.socials.twitter && (
                                <a
                                  href={member.socials.twitter}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-slate-400 hover:text-accentBlue transition-colors"
                                  aria-label={tA("twitter", { name: member.name })}
                                >
                                  <Twitter size={18} />
                                </a>
                              )}
                              {member.socials.github && (
                                <a
                                  href={member.socials.github}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-slate-400 hover:text-accentBlue transition-colors"
                                  aria-label={tA("github", { name: member.name })}
                                >
                                  <Github size={18} />
                                </a>
                              )}
                              {member.socials.email && (
                                <a
                                  href={`mailto:${member.socials.email}`}
                                  className="text-slate-400 hover:text-accentBlue transition-colors"
                                  aria-label={tA("emailMember", { name: member.name })}
                                >
                                  <Mail size={18} />
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Dots Indicator */}
            <div className="flex justify-center gap-2 mt-8">
              {teamMembers.map((_, index) => (
                <button
                  key={index}
                  onClick={() => emblaApi?.scrollTo(index)}
                  className={cn(
                    "h-2 rounded-full transition-all duration-300",
                    index === selectedIndex
                      ? "bg-accentBlue w-6"
                      : "bg-black/30 hover:bg-black/50 w-2",
                  )}
                  aria-label={tA("goToSlide", { number: index + 1 })}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
