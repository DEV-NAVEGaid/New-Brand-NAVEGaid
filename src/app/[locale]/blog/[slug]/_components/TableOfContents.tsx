"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useTranslations } from "next-intl";

interface TocHeading {
  id: string;
  text: string;
  level: number;
}

interface TableOfContentsProps {
  variant: "mobile" | "desktop";
}

export default function TableOfContents({ variant }: TableOfContentsProps) {
  const t = useTranslations("BlogPost");
  const [headings, setHeadings] = useState<TocHeading[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const isScrolling = useRef(false);

  // Scan DOM for h2/h3 headings with IDs on mount
  useEffect(() => {
    const elements = document.querySelectorAll("h2[id], h3[id]");
    const found: TocHeading[] = [];
    elements.forEach((el) => {
      found.push({
        id: el.id,
        text: el.textContent || "",
        level: el.tagName === "H3" ? 3 : 2,
      });
    });
    setHeadings(found);
  }, []);

  // Track active heading via scroll position
  const updateActive = useCallback(() => {
    if (isScrolling.current || headings.length === 0) return;

    const scrollY = window.scrollY;
    const offset = 120;

    let current = headings[0]?.id || "";

    for (const h of headings) {
      const el = document.getElementById(h.id);
      if (el) {
        const top = el.getBoundingClientRect().top + scrollY;
        if (scrollY >= top - offset) {
          current = h.id;
        } else {
          break;
        }
      }
    }

    setActiveId(current);
  }, [headings]);

  useEffect(() => {
    if (headings.length === 0) return;

    updateActive();

    window.addEventListener("scroll", updateActive, { passive: true });
    return () => window.removeEventListener("scroll", updateActive);
  }, [headings, updateActive]);

  // Keep the active entry visible when the list is taller than its scroll box.
  // Scrolls only the list, never the page (scrollIntoView would move the page too).
  // Skipped while a clicked link is scrolling the page: Chrome cancels the page's smooth
  // scroll when a second smooth scroll starts, so the first click would go nowhere.
  useEffect(() => {
    if (isScrolling.current) return;
    const list = listRef.current;
    const item = list?.querySelector<HTMLElement>(`[data-toc-id="${CSS.escape(activeId)}"]`);
    if (!list || !item) return;
    const { top, bottom } = item.getBoundingClientRect();
    const box = list.getBoundingClientRect();
    if (top < box.top || bottom > box.bottom) {
      list.scrollTo({ top: item.offsetTop - list.clientHeight / 3, behavior: "smooth" });
    }
  }, [activeId]);

  if (headings.length < 2) return null;

  const handleClick = (e: React.MouseEvent, id: string) => {
    isScrolling.current = true;
    setActiveId(id);
    const done = () => {
      isScrolling.current = false;
    };

    // Desktop runs Lenis smooth scrolling (SmoothScroll.tsx). A native anchor jump made
    // while Lenis is still gliding from a wheel scroll gets overwritten on its next frame,
    // so the first click after scrolling went nowhere. Scroll through Lenis instead;
    // -96 matches the h2/h3 scroll-margin-top that clears the fixed header.
    const lenis = window.lenisInstance;
    const target = document.getElementById(id);
    if (lenis && target) {
      e.preventDefault();
      history.replaceState(null, "", `#${id}`);
      lenis.scrollTo(target, { offset: -96, onComplete: done });
      return;
    }

    // Mobile (no Lenis): close the open panel first, then let the browser jump.
    if (detailsRef.current?.open) {
      e.preventDefault();
      detailsRef.current.open = false;
      setTimeout(() => {
        window.location.hash = id;
      }, 50);
    }
    setTimeout(done, 800);
  };

  // A short dash before each entry; the active one grows and darkens.
  const items = headings.map((h) => {
    const active = activeId === h.id;
    return (
      <li key={h.id} className={h.level === 3 ? "pl-4" : ""}>
        <a
          href={`#${h.id}`}
          data-toc-id={h.id}
          onClick={(e) => handleClick(e, h.id)}
          aria-current={active ? "location" : undefined}
          className={`group flex w-full items-start gap-3 py-1.5 text-left font-geist text-sm transition-colors duration-150 ${
            active ? "text-bgDark" : "text-textGray hover:text-bgDark"
          }`}
        >
          <span
            aria-hidden
            className={`mt-[0.65em] h-px shrink-0 transition-all duration-200 ${
              active ? "w-6 bg-bgDark" : "w-3 bg-gray-300 group-hover:w-4 group-hover:bg-bgDark/50"
            }`}
          />
          <span className="line-clamp-2">{h.text}</span>
        </a>
      </li>
    );
  });

  if (variant === "mobile") {
    const activeText = headings.find((h) => h.id === activeId)?.text;
    // Sticky just under the fixed mobile header, so it follows the reader through the article.
    return (
      <details
        ref={detailsRef}
        className="xl:hidden sticky top-[76px] z-20 mb-10 overflow-hidden rounded-xs bg-gray-50/95 backdrop-blur-xs"
      >
        <summary className="px-5 py-3 cursor-pointer">
          <span className="block font-geist-mono text-xs uppercase tracking-[0.12em] text-textGray">
            {t("onThisPage")}
          </span>
          {activeText && (
            <span className="block mt-0.5 font-geist text-sm text-bgDark truncate">{activeText}</span>
          )}
        </summary>
        <div ref={listRef} data-lenis-prevent className="toc-scroll max-h-[55vh] overflow-y-auto">
          <ul className="px-5 pb-4 space-y-0.5">{items}</ul>
        </div>
      </details>
    );
  }

  // The label stays put; only the list scrolls. data-lenis-prevent lets the mouse wheel
  // scroll the list natively instead of Lenis turning it into a page scroll.
  return (
    <div className="sticky top-24 flex max-h-[calc(100vh-7rem)] flex-col">
      <p className="mb-2 font-geist-mono text-xs uppercase tracking-[0.12em] text-textGray">
        {t("onThisPage")}
      </p>
      <div ref={listRef} data-lenis-prevent className="toc-scroll min-h-0 flex-1 overflow-y-auto pr-2">
        <ul className="space-y-0.5 py-3">{items}</ul>
      </div>
    </div>
  );
}
