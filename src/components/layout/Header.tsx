"use client";

import Image from "next/image";
import { usePathname } from "@/i18n/routing";
import { IntentLink as Link } from "@/components/ui/IntentLink";
import {
  Mail, ArrowUpRight, ChevronDown, Code2, TrendingUp, Sparkles, ScanSearch, Palette,
  Users, MessageSquareQuote, FileText, LayoutGrid, BookOpen, Plus, ArrowRightLeft, Bot,
  type LucideIcon,
} from "lucide-react";
import { useState, useRef, useEffect, useLayoutEffect, type CSSProperties, type FocusEvent } from "react";
import PillCta from "@/components/ui/PillCta";
import { THEMES_LAUNCHED } from "@/lib/themes/launch";
import { parseLuminance } from "@/lib/utils/luminance";
import LanguageSwitcher from "./LanguageSwitcher";
import ProgressiveBlur from "./ProgressiveBlur";
import { useTranslations } from "next-intl";

type NavKey =
  | "homepage" | "testimonials" | "aboutUs" | "contactUs" | "services" | "appsFreeTools"
  | "developmentCustomization" | "growthSeo" | "storeMigration" | "aiOps" | "hireDevelopers" | "aiReadiness"
  | "productOptimizer" | "qaScanner"
  | "blog" | "resources" | "company" | "allApps" | "ourThemes" | "ourWork" | "caseStudies" | "projects";
// `preview` is the image the desktop dropdown shows on the right while this link is hovered
// (copy in Navigation.previews).
type NavLink = { labelKey: NavKey; href: string; icon?: LucideIcon; preview?: string };
// A group with no href is a pure dropdown trigger (Services and Company have no hub page).
// `featured` fills the card on the right of its desktop dropdown until a link is hovered
// (copy in Navigation.featured).
type NavItem =
  | NavLink
  | {
      labelKey: NavKey;
      href?: string;
      children: NavLink[];
      featured: { image: string; href: string };
    };

const navigationItems: NavItem[] = [
  {
    labelKey: "services",
    children: [
      {
        labelKey: "aiOps",
        href: "/booking?source=nav-services&type=ai-ops",
        icon: Bot,
        preview: "/Pictures/navegaid-ecommerce-experts-team-640w.webp",
      },
      {
        labelKey: "developmentCustomization",
        href: "/pricing",
        icon: Code2,
        preview: "/desktop-web-screenshots-resized/house-of-geve-desktop-shopify-design-640w.webp",
      },
      {
        labelKey: "hireDevelopers",
        href: "/services/hire-shopify-developers",
        icon: Users,
        preview: "/article/shopify-website-cost-usa-2026-640w.webp",
      },
      {
        labelKey: "growthSeo",
        href: "/seo-package",
        icon: TrendingUp,
        preview: "/article/generative-engine-optimization-geo-ecommerce-ai-search-640w.webp",
      },
      {
        labelKey: "storeMigration",
        href: "/services/shopify-migration",
        icon: ArrowRightLeft,
        preview: "/article/woocommerce-to-shopify-migration-seo-640w.webp",
      },
      {
        labelKey: "aiReadiness",
        href: "/services/ai-readiness-check",
        icon: ScanSearch,
        preview: "/apps/sqa/workspace-front-640w.webp",
      },
    ],
    featured: {
      image: "/Pictures/navegaid-ecommerce-web-development-team-640w.webp",
      href: "/booking?source=nav-services&type=cta",
    },
  },
  {
    labelKey: "ourWork",
    children: [
      {
        labelKey: "caseStudies",
        href: "/case-studies",
        icon: FileText,
        preview: "/desktop-web-screenshots-resized/sol-eyewear-desktop-shopify-design-640w.webp",
      },
      {
        labelKey: "projects",
        href: "/projects",
        icon: LayoutGrid,
        preview: "/desktop-web-screenshots-resized/galeri-labs-desktop-website-design-alt-640w.webp",
      },
    ],
    featured: {
      image: "/desktop-web-screenshots-resized/house-of-geve-desktop-shopify-design-640w.webp",
      href: "/case-studies",
    },
  },
  {
    labelKey: "appsFreeTools",
    href: "/apps",
    children: [
      {
        labelKey: "productOptimizer",
        href: "/apps/product-optimizer",
        icon: Sparkles,
        preview: "/article/ecommerce-conversion-optimization-tips-640w.webp",
      },
      {
        labelKey: "qaScanner",
        href: "/apps/shopify-qa-scanner",
        icon: ScanSearch,
        preview: "/apps/sqa/workspace-front-640w.webp",
      },
    ],
    featured: { image: "/apps/sqa/workspace-front-640w.webp", href: "/apps" },
  },
  {
    labelKey: "resources",
    children: [
      {
        labelKey: "blog",
        href: "/blog",
        icon: BookOpen,
        preview: "/article/shopify-vs-wordpress-vs-wix-vs-webflow-640w.webp",
      },
      ...(THEMES_LAUNCHED
        ? [
            {
              labelKey: "ourThemes" as const,
              href: "/our-shopify-themes",
              icon: Palette,
              preview: "/our-shopify-themes/home-beauty.jpg",
            },
          ]
        : []),
    ],
    featured: {
      image: "/article/ecommerce-website-no-sales-fix-640w.webp",
      href: "/blog",
    },
  },
  {
    labelKey: "company",
    children: [
      {
        labelKey: "aboutUs",
        href: "/about",
        icon: Users,
        preview: "/Pictures/navegaid-shopify-partner-team-photo-640w.webp",
      },
      {
        labelKey: "testimonials",
        href: "/testimonials",
        icon: MessageSquareQuote,
        preview: "/website-screenshot-for-testimonial-page/sol-eyewear-ecommerce-case-study-640w.webp",
      },
      {
        labelKey: "contactUs",
        href: "/contact",
        icon: Mail,
        preview: "/Pictures/navegaid-ecommerce-consultation-team-640w.webp",
      },
    ],
    featured: {
      image: "/Pictures/navegaid-shopify-partner-team-photo-640w.webp",
      href: "/about",
    },
  },
];

const navLinkClass = (darkInk: boolean) =>
  `text-[13px] font-normal font-geist whitespace-nowrap px-1.5 py-2 min-[1400px]:px-3 min-[1400px]:text-sm rounded-xs transition-colors duration-200 ${
    darkInk ? "text-bgDark hover:bg-black/5" : "text-white hover:bg-black"
  }`;
// Dropdown trigger: same look as the plain links, plus the open state (fill + flipped chevron).
const triggerClass = (darkInk: boolean, open: boolean) =>
  `${navLinkClass(darkInk)} inline-flex items-center gap-1 ${
    open ? (darkInk ? "bg-black/5" : "bg-black") : ""
  }`;
const chevronClass = (open: boolean) =>
  `w-3.5 h-3.5 transition-transform duration-200 ease-out-strong ${open ? "rotate-180" : ""}`;

type NavGroup = Extract<NavItem, { children: NavLink[] }>;
const hasChildren = (item: NavItem): item is NavGroup => "children" in item;

// One dropdown's content, after grafit.agency: a full-width sheet ruled into two columns, the
// group's links on the left and a wide preview card on the right that follows the hovered link
// (the group's featured card until one is hovered). One highlight slides between the links
// instead of each one flashing its own background; it is written straight to the element's style
// so hovering never re-renders the header.
function MenuList({ group, onNavigate }: { group: NavGroup; onNavigate: () => void }) {
  const t = useTranslations("Navigation");
  const listRef = useRef<HTMLUListElement>(null);
  const highlightRef = useRef<HTMLSpanElement>(null);
  const [hovered, setHovered] = useState<number | null>(null);

  const moveHighlight = (target: HTMLElement) => {
    const highlight = highlightRef.current;
    if (!highlight) return;
    const isHidden = highlight.style.opacity !== "1";
    // Coming from hidden it should appear in place, not slide in from the last item.
    if (isHidden) highlight.style.transition = "none";
    // Measured against the list, not with offsetTop: each item carries a transform from the
    // menu-switch slide, which makes the item (not the list) the link's offsetParent.
    const list = listRef.current;
    const top = list ? target.getBoundingClientRect().top - list.getBoundingClientRect().top : 0;
    highlight.style.transform = `translateY(${top}px)`;
    highlight.style.height = `${target.offsetHeight}px`;
    if (isHidden) {
      void highlight.offsetHeight; // commit the jump before re-enabling transitions
      highlight.style.transition = "";
    }
    highlight.style.opacity = "1";
  };
  const hideHighlight = () => {
    if (highlightRef.current) highlightRef.current.style.opacity = "0";
  };

  const link = hovered === null ? null : group.children[hovered];
  const preview = link?.preview
    ? {
        key: link.labelKey,
        href: link.href,
        image: link.preview,
        title: t(`previews.${link.labelKey}.title`),
        description: t(`previews.${link.labelKey}.description`),
      }
    : {
        key: "featured",
        href: group.featured.href,
        image: group.featured.image,
        title: t(`featured.${group.labelKey}.title`),
        description: t(`featured.${group.labelKey}.description`),
      };
  const images = [
    { key: "featured", src: group.featured.image },
    ...group.children.flatMap((child) =>
      child.preview ? [{ key: child.labelKey as string, src: child.preview }] : [],
    ),
  ];

  const columnLabel =
    "flex h-12 items-center border-b border-gray-200 px-3 font-geist text-[13px] uppercase tracking-[0.04em] text-gray-500";

  return (
    <div className="grid grid-cols-[minmax(18rem,25%)_1fr]">
      {/* Left column: the group's name over its links. */}
      <div className="border-r border-gray-200">
        <p className={columnLabel}>{t(group.labelKey)}</p>
        <ul
          ref={listRef}
          className="relative my-3 mr-3"
          onMouseLeave={hideHighlight}
          onBlur={(e) => {
            if (!listRef.current?.contains(e.relatedTarget as Node | null)) hideHighlight();
          }}
        >
          <span ref={highlightRef} aria-hidden="true" className="nav-dropdown-highlight" />
          {group.children.map(({ labelKey, href, icon: Icon }, i) => (
            <li key={href} className="navm-item">
              <Link
                href={href}
                onClick={onNavigate}
                onMouseEnter={(e) => {
                  moveHighlight(e.currentTarget);
                  setHovered(i);
                }}
                onFocus={(e) => {
                  moveHighlight(e.currentTarget);
                  setHovered(i);
                }}
                className="relative flex items-center gap-4 px-3 py-3.5 font-geist text-lg text-gray-900 focus-visible:outline-hidden"
              >
                {Icon && (
                  <Icon aria-hidden="true" className="size-[18px] shrink-0 text-gray-500" strokeWidth={1.25} />
                )}
                {t(labelKey)}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {/* Right column: a wide preview card that follows the hovered link (the group's featured
          card until one is hovered). Every image of the menu is loaded as soon as the panel opens
          and they crossfade, so a hover never shows an empty frame; the text is keyed by what it
          shows, so each swap replays its fade-in. */}
      <div className="relative">
        {/* "+" where the column divider meets the label rule. */}
        <Plus
          aria-hidden="true"
          className="absolute left-0 top-12 z-10 size-3 -translate-x-1/2 -translate-y-1/2 bg-white text-gray-400"
          strokeWidth={1.5}
        />
        <p className={`${columnLabel} px-6`}>{t("featuredLabel")}</p>
        <div className="p-1.5">
          <Link
            href={preview.href}
            onClick={onNavigate}
            className="group/featured grid h-[13.5rem] grid-cols-[1.4fr_1fr] overflow-hidden bg-[#161616] text-white focus-visible:outline-hidden"
          >
            <span key={preview.key} className="navm-preview flex min-w-0 flex-col justify-between p-7">
              <span className="self-start border border-white/20 bg-white/5 px-2 py-1 font-geist text-[11px] uppercase tracking-[0.06em] text-white/80">
                {link ? t(link.labelKey) : t(group.labelKey)}
              </span>
              <span className="block max-w-xl">
                <span className="flex items-start gap-1.5 font-outfit text-[22px] font-light leading-snug">
                  <span className="line-clamp-2">{preview.title}</span>
                  <ArrowUpRight
                    aria-hidden="true"
                    className="mt-1 size-5 shrink-0 transition-transform duration-200 group-hover/featured:-translate-y-0.5 group-hover/featured:translate-x-0.5"
                  />
                </span>
                <span className="mt-1.5 line-clamp-2 block font-geist text-sm leading-snug text-white/65">
                  {preview.description}
                </span>
              </span>
            </span>
            <span className="relative block overflow-hidden bg-white/5">
              {images.map(({ key, src }) => (
                <Image
                  key={key}
                  src={src}
                  alt=""
                  fill
                  sizes="30vw"
                  className={`object-cover transition-[opacity,scale] duration-300 ease-out group-hover/featured:scale-[1.03] ${
                    key === preview.key ? "opacity-100" : "opacity-0"
                  }`}
                />
              ))}
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}

type Phase = "closed" | "open" | "closing";
type Box = { left: number; width: number; bridge: number };

const CLOSE_DELAY = 120; // grace period for the pointer to travel from a trigger into the panel
const CLOSE_DURATION = 200; // matches navm-sheet-out in globals.css

// Desktop nav with one shared dropdown sheet, after grafit.agency: a full-width sheet unrolls
// under the header, and switching menus slides the incoming one in from the side the pointer
// moved towards while the outgoing one slides out the other way. `onOpenChange` lets the header
// turn solid white while the sheet is open, so bar and sheet read as one surface.
// Keyframes and timings live in globals.css (.navm-*).
function DesktopNav({
  linkInk,
  onOpenChange,
}: {
  /** Per link, in order: true for dark ink. */
  linkInk: (index: number) => boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("Navigation");
  const [phase, setPhase] = useState<Phase>("closed");
  const [active, setActive] = useState<number | null>(null);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [dir, setDir] = useState<"left" | "right" | null>(null);
  const [box, setBox] = useState<Box | null>(null);

  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRefs = useRef<Record<number, HTMLElement | null>>({});
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const endTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const clearTimers = () => {
    clearTimeout(closeTimer.current);
    clearTimeout(endTimer.current);
  };

  const open = (index: number) => {
    clearTimers();
    if (phase === "open" && active === index) return;
    if (phase === "open" && active !== null) {
      setLeaving(active);
      setDir(index > active ? "right" : "left");
    } else {
      setLeaving(null);
      setDir(null);
    }
    setActive(index);
    setPhase("open");
  };

  const finish = () => {
    setPhase("closed");
    setActive(null);
    setLeaving(null);
    setDir(null);
    setBox(null);
  };

  const close = () => {
    clearTimers();
    if (phase === "closed") return;
    setPhase("closing");
    endTimer.current = setTimeout(finish, CLOSE_DURATION);
  };

  const scheduleClose = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(close, CLOSE_DELAY);
  };

  // Clicking a link closes the panel at once instead of leaving it over the next page.
  const closeNow = () => {
    clearTimers();
    finish();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  };

  useEffect(() => clearTimers, []);

  const shown = phase !== "closed";

  useEffect(() => {
    onOpenChange(phase === "open");
  }, [phase, onOpenChange]);

  // Stretch the sheet across the floating bar, before paint. The nav sits in a centred,
  // transformed box, so the sheet is placed against the bar's rect rather than with
  // left/right: 0. Its top starts at the bottom of this nav and pads down to the bar's
  // bottom edge, so the pointer can travel from a trigger into the sheet without leaving it.
  useLayoutEffect(() => {
    if (!shown) return;
    const place = () => {
      const wrap = wrapRef.current;
      const header = wrap?.closest("header");
      if (!wrap || !header) return;
      // The sheet hangs from the floating bar: same left edge, same width, top at its bottom.
      const bar = header.querySelector<HTMLElement>("[data-header-bar]") ?? header;
      const w = wrap.getBoundingClientRect();
      const r = bar.getBoundingClientRect();
      const next = {
        left: r.left - w.left,
        width: r.width,
        bridge: Math.max(0, r.bottom - w.bottom),
      };
      setBox((prev) =>
        prev &&
        prev.left === next.left &&
        prev.width === next.width &&
        prev.bridge === next.bridge
          ? prev
          : next,
      );
    };
    place();
    // The header's entrance animation moves the nav for its first half second, so a sheet
    // opened during it is placed again once it settles.
    const header = wrapRef.current?.closest("header");
    window.addEventListener("resize", place);
    header?.addEventListener("animationend", place);
    return () => {
      window.removeEventListener("resize", place);
      header?.removeEventListener("animationend", place);
    };
  }, [shown]);

  return (
    <div
      ref={wrapRef}
      className="relative flex items-center h-full min-[1400px]:gap-4"
      onMouseLeave={scheduleClose}
      onMouseEnter={() => clearTimeout(closeTimer.current)}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || active === null) return;
        const trigger = triggerRefs.current[active];
        close();
        trigger?.focus();
      }}
      onBlur={(e) => {
        if (!wrapRef.current?.contains(e.relatedTarget as Node | null)) close();
      }}
    >
      {navigationItems.map((item, index) => {
        const enter = { "--d": `${160 + index * 50}ms` } as CSSProperties;
        if (!hasChildren(item)) {
          return (
            <Link
              key={item.labelKey}
              href={item.href}
              onMouseEnter={close}
              data-nav-link
              className={`${navLinkClass(linkInk(index))} header-enter`}
              style={enter}
            >
              {t(item.labelKey)}
            </Link>
          );
        }
        const isOpen = phase === "open" && active === index;
        const triggerProps = {
          ref: (el: HTMLElement | null) => {
            triggerRefs.current[index] = el;
          },
          "data-nav-link": true,
          className: triggerClass(linkInk(index), isOpen),
          "aria-expanded": isOpen,
          "aria-controls": `nav-menu-${item.labelKey}`,
          onMouseEnter: () => open(index),
          onFocus: (e: FocusEvent<HTMLElement>) => {
            if (e.currentTarget.matches(":focus-visible")) open(index);
          },
        };
        const label = (
          <>
            {t(item.labelKey)}
            <ChevronDown className={chevronClass(isOpen)} aria-hidden="true" />
          </>
        );
        return (
          <div key={item.labelKey} className="header-enter" style={enter}>
            {item.href ? (
              <Link href={item.href} onClick={closeNow} {...triggerProps}>
                {label}
              </Link>
            ) : (
              <button
                type="button"
                {...triggerProps}
                onClick={() => (isOpen ? close() : open(index))}
              >
                {label}
              </button>
            )}
          </div>
        );
      })}

      {/* The shared sheet, full header width. Its top padding is the bridge between the
          trigger and the sheet. The active menu sets the height; the others overlay it. */}
      {shown && (
        <div
          className="absolute top-full"
          style={{
            left: box?.left ?? 0,
            width: box?.width,
            paddingTop: box?.bridge,
            visibility: box ? undefined : "hidden",
          }}
        >
          <div
            data-phase={phase}
            className="navm-panel relative overflow-hidden border border-gray-200 bg-white shadow-[0_24px_48px_-24px_rgba(13,31,31,0.25)]"
          >
            {navigationItems.map((item, index) =>
              hasChildren(item) ? (
                <div
                  key={item.labelKey}
                  id={`nav-menu-${item.labelKey}`}
                  data-state={index === active ? "active" : index === leaving ? "leaving" : "idle"}
                  data-dir={dir ?? undefined}
                  className={`navm-content ${
                    index === active ? "relative" : "absolute inset-x-0 top-0"
                  }`}
                >
                  <MenuList group={item} onNavigate={closeNow} />
                </div>
              ) : null,
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Luminance of the first opaque background under a point, skipping the header itself. */
function backgroundLuminanceAt(x: number, y: number, header: HTMLElement): number | null {
  for (const el of document.elementsFromPoint(x, y)) {
    if (header.contains(el)) continue;
    let node: Element | null = el;
    while (node) {
      const style = getComputedStyle(node);
      const fromColor = parseLuminance(style.backgroundColor);
      if (fromColor !== null) return fromColor;
      // Gradient backgrounds: read the first colour stop.
      if (style.backgroundImage.includes("gradient")) {
        const first = parseLuminance(style.backgroundImage);
        if (first !== null) return first;
      }
      node = node.parentElement;
    }
  }
  return parseLuminance(getComputedStyle(document.body).backgroundColor);
}

export default function Header() {
  const t = useTranslations("Navigation");
  const tA = useTranslations("A11y");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  // Mobile menu, after daylit.com: a sheet that drops from the bar with one accordion row
  // per group; at most one group is expanded at a time.
  const [openGroup, setOpenGroup] = useState<number | null>(null);
  const pathname = usePathname();
  // App visitors (optimizer, QA scanner) don't know us yet: send them to the contact
  // page to explore NAVEGaid first instead of straight into booking a call.
  const isOptimizer = pathname.startsWith("/apps");
  const isCurrent = (href: string) => pathname === href;
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);
  const desktopMenuOpenRef = useRef(false);
  useEffect(() => {
    desktopMenuOpenRef.current = desktopMenuOpen;
  }, [desktopMenuOpen]);
  // The glass is clear, so the ink follows whatever sits behind the bar: dark ink on light
  // sections, white ink on dark ones. An open menu is a light surface, so it takes dark ink.
  const [onDarkSurface, setOnDarkSurface] = useState(false);
  // The logo and each desktop link are sampled on their own: on split pages (Contact) the bar
  // runs over a dark half and a light half.
  const [logoOnDark, setLogoOnDark] = useState(false);
  const [linksOnDark, setLinksOnDark] = useState<boolean[]>([]);
  const darkInk = desktopMenuOpen || isMobileMenuOpen || !onDarkSurface;
  const darkLogo = desktopMenuOpen || isMobileMenuOpen || !logoOnDark;
  // Glass that fades out towards the bottom. The tint stays even and the mask does the
  // fading, so the blur fades with it (one fade, not a gradient multiplied by a mask,
  // which would wash out too fast).
  const glassTint = "bg-transparent backdrop-blur-md";
  const glassMask =
    "[mask-image:linear-gradient(to_bottom,black_40%,transparent)]";

  // Hide on scroll down, show on scroll up. 8px hysteresis so trackpads don't flicker,
  // never inside the top zone, never while the menu is open or focus is in the header.
  const [hidden, setHidden] = useState(false);
  const lastScrollY = useRef(0);
  const frame = useRef(0);
  const desktopRef = useRef<HTMLElement>(null);
  const mobileRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setHidden(false);
    lastScrollY.current = window.scrollY;
  }, [pathname]);

  // Sample the page under the middle of the bar and pick ink by its luminance.
  useEffect(() => {
    let raf = 0;
    const sample = () => {
      raf = 0;
      const header = [desktopRef.current, mobileRef.current].find(
        (el) => el && el.offsetHeight > 0,
      );
      if (!header) return;
      const rect = header.getBoundingClientRect();
      const y = Math.max(1, Math.min(rect.bottom, 64) - 8);
      const isDark = (x: number) => {
        const lum = backgroundLuminanceAt(x, y, header);
        return lum !== null && lum < 0.4;
      };
      // The right of the bar: menu icon, language switcher and call to action.
      setOnDarkSurface([0.6, 0.75, 0.9].filter((part) => isDark(window.innerWidth * part)).length >= 2);
      setLogoOnDark(isDark(window.innerWidth * 0.06));
      const links = [...header.querySelectorAll("[data-nav-link]")].map((link) => {
        const box = link.getBoundingClientRect();
        return isDark(box.left + box.width / 2);
      });
      setLinksOnDark((prev) =>
        prev.length === links.length && prev.every((dark, i) => dark === links[i]) ? prev : links,
      );
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(sample);
    };
    // Sections can mount or restyle after load (client components, fonts, images).
    const timers = [100, 600, 1500].map((ms) => window.setTimeout(schedule, ms));
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      timers.forEach(clearTimeout);
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => {
      if (frame.current) return;
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        // Negative scrollY is the iOS overscroll bounce.
        const y = Math.max(0, window.scrollY);
        const delta = y - lastScrollY.current;
        if (Math.abs(delta) < 8) return;
        const height = desktopRef.current?.offsetHeight || mobileRef.current?.offsetHeight || 80;
        const focused =
          desktopRef.current?.contains(document.activeElement) ||
          mobileRef.current?.contains(document.activeElement);
        setHidden(
          delta > 0 && y > height && !isMobileMenuOpen && !focused && !desktopMenuOpenRef.current,
        );
        lastScrollY.current = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [isMobileMenuOpen]);

  // Opening the menu expands the group holding the current page, so you see where you are;
  // otherwise every group starts collapsed.
  const toggleMobileMenu = () => {
    if (!isMobileMenuOpen) {
      const current = navigationItems.findIndex(
        (item) =>
          (hasChildren(item) && item.children.some((child) => isCurrent(child.href))) ||
          (item.href !== undefined && isCurrent(item.href)),
      );
      setOpenGroup(current >= 0 ? current : null);
    }
    setIsMobileMenuOpen((prev) => !prev);
  };
  const ctaHref = isOptimizer ? "/contact" : "/booking?source=header-cta&type=cta";

  // ===========================================================================
  // 0. SAFETY: AUTO-CLOSE ON RESIZE & BODY SCROLL LOCK
  // ===========================================================================
  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 1024px)");

    const handleChange = (e: MediaQueryListEvent | MediaQueryList) => {
      if (e.matches) setIsMobileMenuOpen(false);
    };

    handleChange(mediaQuery);
    mediaQuery.addEventListener("change", handleChange);

    return () => {
      mediaQuery.removeEventListener("change", handleChange);
    };
  }, []);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileMenuOpen]);

  // Escape closes the mobile menu.
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsMobileMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isMobileMenuOpen]);

  return (
    <>
      {/* --- DESKTOP HEADER --- */}
      <div>
        <header
          ref={desktopRef}
          onFocusCapture={() => setHidden(false)}
          className={`hidden lg:block fixed top-0 left-0 right-0 z-50 transition-transform duration-300 ease-out motion-reduce:transition-none ${
            hidden ? "-translate-y-full" : "translate-y-0"
          }`}
        >
          <ProgressiveBlur edge="top" className="absolute inset-0" />
          <div
            aria-hidden
            className={`pointer-events-none absolute inset-0 ${glassMask} ${glassTint}`}
          />
          {/* Floating bar: inset from the top and held to the page gutter, the same width as
              the dropdown sheet that hangs from it. */}
          <div className="relative px-page-4 lg:px-page-6 pt-3">
          <div
            data-header-bar
            className="relative isolate flex items-center h-16 px-5"
          >
            {/* Solid white while the dropdown is open, so bar and sheet are one surface. */}
            <div
              aria-hidden
              className={`pointer-events-none absolute inset-0 -z-10 border border-b-0 border-gray-200 bg-white transition-opacity duration-200 ${
                desktopMenuOpen ? "opacity-100" : "opacity-0"
              }`}
            />
            {/* Logo Container */}
            <Link href="/" className="shrink-0">
              <div className="header-enter inline-flex h-[52px] items-center justify-center">
                <div
                  className={`relative w-28 min-[1400px]:w-32 h-10 ${darkLogo ? "invert" : ""}`}
                >
                  <Image
                    src="/navegaid-ecommerce-agency-white-logo.svg"
                    alt="NAVEGaid"
                    fill
                    sizes="8rem"
                    className="object-contain"
                    priority
                  />
                </div>
              </div>
            </Link>

            {/* Navigation Container with Language Switcher - Centred on the bar; below 1400px the
                German labels need the room, so it is centred between logo and button instead. */}
            <div className="mx-auto flex items-center gap-2 min-[1400px]:absolute min-[1400px]:left-1/2 min-[1400px]:top-1/2 min-[1400px]:-translate-x-1/2 min-[1400px]:-translate-y-1/2 min-[1400px]:gap-3">
              <nav
                className="header-enter h-[52px] min-[1400px]:px-4"
                style={{ "--d": "80ms" } as CSSProperties}
              >
                <DesktopNav
                  linkInk={(index) => desktopMenuOpen || !(linksOnDark[index] ?? onDarkSurface)}
                  onOpenChange={setDesktopMenuOpen}
                />
              </nav>
              <div className="header-enter" style={{ "--d": "420ms" } as CSSProperties}>
                <LanguageSwitcher
                  variant="desktop"
                  iconColor={darkInk ? "#0d1f1f" : "#ffffff"}
                />
              </div>
            </div>

            {/* CTA Button */}
            <div className="flex items-center gap-3 min-[1400px]:ml-auto">
              <div
                className="header-enter"
                style={{ "--d": "480ms" } as CSSProperties}
              >
                <PillCta href={ctaHref} size="sm" inverse={!darkInk} className="max-[1399px]:[&>span:first-child]:rounded-xs max-[1399px]:[&>span:first-child]:px-4 max-[1399px]:[&>span:last-child]:hidden">
                  {t("letsTalk")}
                </PillCta>
              </div>
            </div>
          </div>
          </div>
        </header>
      </div>

      {/* --- MOBILE HEADER --- */}
      {/* After daylit.com: logo left, menu toggle right. Opening it drops a light sheet from
          the bar with one accordion row per group and two buttons at the bottom. */}
      <header
        ref={mobileRef}
        onFocusCapture={() => setHidden(false)}
        className={`lg:hidden fixed inset-x-0 top-0 z-9999 transition-transform duration-300 ease-out motion-reduce:transition-none ${
          hidden ? "-translate-y-full" : "translate-y-0"
        }`}
      >
        <div className="header-enter relative px-4 pt-3">
          {isMobileMenuOpen ? (
            // Solid while the menu is open, so bar and sheet read as one surface.
            <div aria-hidden className="pointer-events-none absolute inset-0 bg-[#fbfaf7]" />
          ) : (
            <>
              <ProgressiveBlur edge="top" className="absolute inset-0" />
              <div aria-hidden className={`pointer-events-none absolute inset-0 ${glassMask} ${glassTint}`} />
            </>
          )}
          <div className="relative flex h-[52px] items-center justify-between pl-1">
            <Link href="/" className="relative block w-28 h-9 after:absolute after:-inset-y-1 after:inset-x-0" onClick={() => setIsMobileMenuOpen(false)}>
              <Image
                src="/navegaid-ecommerce-agency-white-logo.svg"
                alt="NAVEGaid"
                fill
                sizes="7rem"
                className={`object-contain object-left transition-[filter] duration-300 ${darkLogo ? "invert" : ""}`}
                priority
              />
            </Link>

            <div
              className={`flex items-center transition-colors duration-300 ${
                darkInk ? "text-bgDark" : "text-white"
              }`}
            >
              <LanguageSwitcher variant="mobile-header" iconColor={darkInk ? "#0d1f1f" : "#ffffff"} />
              <button
                type="button"
                onClick={toggleMobileMenu}
                className="-mr-1 px-2.5 py-3 [-webkit-tap-highlight-color:transparent]"
                aria-label={isMobileMenuOpen ? tA("closeMenu") : tA("openMenu")}
                aria-expanded={isMobileMenuOpen}
                aria-controls="mobile-nav"
              >
                {/* Two lines that cross into an X. */}
                <span aria-hidden="true" className="relative block h-5 w-6">
                  <span
                    className={`absolute left-0 h-[1.5px] w-6 rounded-full bg-current transition-[top,transform] duration-300 ease-out-strong ${
                      isMobileMenuOpen ? "top-[9px] rotate-45" : "top-[5px] rotate-0"
                    }`}
                  />
                  <span
                    className={`absolute left-0 h-[1.5px] w-6 rounded-full bg-current transition-[top,transform] duration-300 ease-out-strong ${
                      isMobileMenuOpen ? "top-[9px] -rotate-45" : "top-[13px] rotate-0"
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Tapping the dimmed page below the sheet closes the menu. */}
      <div
        aria-hidden="true"
        onClick={() => setIsMobileMenuOpen(false)}
        className={`lg:hidden fixed inset-0 z-9997 bg-black/25 transition-opacity duration-300 ease-out-strong ${
          isMobileMenuOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <div
        id="mobile-nav"
        role="dialog"
        aria-modal="true"
        aria-label={tA("mainMenu")}
        inert={!isMobileMenuOpen}
        className={`lg:hidden fixed inset-x-0 top-16 z-9998 flex max-h-[calc(100dvh-4rem)] flex-col border-b border-black/10 bg-[#fbfaf7] shadow-[0_24px_48px_-24px_rgba(13,31,31,0.35)] transition-[opacity,translate,visibility] duration-300 ease-out-strong ${
          isMobileMenuOpen ? "visible translate-y-0 opacity-100" : "invisible -translate-y-2 opacity-0"
        }`}
      >
        {/* One accordion row per group; expanding one collapses the others. */}
        <nav
          aria-label={tA("mainNav")}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 scrollbar-none [&::-webkit-scrollbar]:hidden"
        >
          <ul>
            {navigationItems.map((item, index) => {
              const close = () => setIsMobileMenuOpen(false);
              if (!hasChildren(item)) {
                return (
                  <li key={item.labelKey} className="border-b border-black/10">
                    <Link
                      href={item.href}
                      onClick={close}
                      aria-current={isCurrent(item.href) ? "page" : undefined}
                      className="flex items-center justify-between px-1 py-4 font-geist text-[17px] text-bgDark"
                    >
                      <span>{t(item.labelKey)}</span>
                      <ArrowUpRight aria-hidden="true" className="size-4 text-gray-500" />
                    </Link>
                  </li>
                );
              }
              const expanded = openGroup === index;
              const showFeatured = !item.children.some((l) => l.href === item.featured.href);
              return (
                <li key={item.labelKey} className="border-b border-black/10">
                  <button
                    type="button"
                    id={`mobile-group-${item.labelKey}`}
                    aria-expanded={expanded}
                    aria-controls={`mobile-panel-${item.labelKey}`}
                    onClick={() => setOpenGroup(expanded ? null : index)}
                    className="flex w-full items-center justify-between px-1 py-4 text-left font-geist text-[17px] text-bgDark [-webkit-tap-highlight-color:transparent]"
                  >
                    <span>{t(item.labelKey)}</span>
                    <Plus
                      aria-hidden="true"
                      strokeWidth={1.5}
                      className={`size-4 text-gray-500 transition-transform duration-300 ease-out-strong ${
                        expanded ? "rotate-45" : "rotate-0"
                      }`}
                    />
                  </button>
                  {/* Height animates through a 0fr → 1fr grid row. */}
                  <div
                    id={`mobile-panel-${item.labelKey}`}
                    role="region"
                    aria-labelledby={`mobile-group-${item.labelKey}`}
                    inert={!expanded}
                    className={`grid transition-[grid-template-rows] duration-300 ease-out-strong ${
                      expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                    }`}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <ul className="pb-4">
                        {item.children.map(({ labelKey, href, icon: Icon }) => {
                          const current = isCurrent(href);
                          return (
                            <li key={href}>
                              <Link
                                href={href}
                                onClick={close}
                                aria-current={current ? "page" : undefined}
                                className={`flex gap-3 rounded-xs px-1 py-2.5 transition-colors duration-200 active:bg-black/5 [-webkit-tap-highlight-color:transparent] ${
                                  current ? "bg-black/5" : ""
                                }`}
                              >
                                {Icon && (
                                  <Icon
                                    aria-hidden="true"
                                    strokeWidth={1.5}
                                    className="mt-0.5 size-4 shrink-0 text-gray-500"
                                  />
                                )}
                                <span className="min-w-0">
                                  <span className="block font-geist text-[15px] text-bgDark">{t(labelKey)}</span>
                                  <span className="mt-0.5 line-clamp-2 block font-geist text-[13px] leading-snug text-gray-500">
                                    {t(`previews.${labelKey}.description`)}
                                  </span>
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                        {/* The group's featured link (booking for Services, the hub page for
                            Free Tools), unless it only repeats one of the links above. */}
                        {showFeatured && (
                          <li className="mt-2 border-t border-black/10 pt-1">
                            <Link
                              href={item.featured.href}
                              onClick={close}
                              className="flex min-h-11 items-center gap-1.5 px-1 font-geist text-[14px] text-bgDark underline-offset-4 active:underline"
                            >
                              <span>{t(`featured.${item.labelKey}.title`)}</span>
                              <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
                            </Link>
                          </li>
                        )}
                      </ul>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Two buttons side by side: contact (quiet) and the call to action. */}
        <div className="shrink-0 grid grid-cols-2 gap-2 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Link
            href="/contact"
            onClick={() => setIsMobileMenuOpen(false)}
            className="flex h-11 items-center justify-center rounded-xs bg-black/5 font-outfit text-sm text-bgDark transition-colors duration-200 active:bg-black/10"
          >
            <span>{t("contactUs")}</span>
          </Link>
          <PillCta href={ctaHref} size="sm" full onClick={() => setIsMobileMenuOpen(false)}>
            {t("letsTalk")}
          </PillCta>
        </div>
      </div>
    </>
  );
}
