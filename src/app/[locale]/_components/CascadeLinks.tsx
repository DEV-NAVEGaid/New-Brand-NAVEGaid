"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Splits link text into per-character spans so CSS can cascade them on hover.
// Done at runtime so no link markup anywhere in the site has to change.
//
// The original text node is kept in the DOM (inside .cascade-src, font-size 0) so
// React still owns it: when React rewrites a label the mutation is observed and the
// character spans are rebuilt. Screen readers keep reading the real text.
const MAX_CHARS = 60;

function buildChars(link: HTMLElement) {
  link.querySelectorAll(".cascade-word").forEach((node) => node.remove());

  const sources = Array.from(
    link.querySelectorAll<HTMLElement>(".cascade-src"),
  );
  const total = sources.reduce(
    (count, source) =>
      count + (source.textContent ?? "").replace(/\s/g, "").length,
    0,
  );

  let index = 0;
  for (const source of sources) {
    const fragment = document.createDocumentFragment();
    for (const chunk of (source.textContent ?? "").split(/(\s+)/)) {
      if (!chunk.trim()) {
        fragment.append(document.createTextNode(chunk));
        continue;
      }
      const word = document.createElement("span");
      word.className = "cascade-word";
      for (const char of Array.from(chunk)) {
        const span = document.createElement("span");
        span.className = "cascade-char";
        span.setAttribute("aria-hidden", "true");
        span.style.setProperty("--ci", String(index));
        span.style.setProperty("--cr", String(Math.max(0, total - 1 - index)));
        span.textContent = char;
        word.append(span);
        index++;
      }
      fragment.append(word);
    }
    source.after(fragment);
  }
}

// React tags every DOM node it has hydrated with a `__reactFiber$…` key. Server HTML
// inside a subtree that has not hydrated yet (lazy/dynamic sections, Suspense) has no
// such key, and rewriting it would cause a hydration mismatch.
function isHydrated(el: HTMLElement) {
  return Object.keys(el).some((key) => key.startsWith("__reactFiber$"));
}

const RETRY_DELAYS = [100, 300, 800, 2000, 5000, 10000, 20000];

// Returns false when the link should be retried later (not hydrated yet).
function wrapLink(link: HTMLElement): boolean {
  if (link.querySelector(".cascade-src")) return true; // still wrapped
  if (!isHydrated(link)) return false;

  const text = link.textContent?.trim() ?? "";
  if (!text || text.length > MAX_CHARS) return true;

  const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  let node = walker.nextNode();
  while (node) {
    if (node.nodeValue?.trim()) nodes.push(node as Text);
    node = walker.nextNode();
  }
  if (!nodes.length) return true;

  for (const textNode of nodes) {
    const source = document.createElement("span");
    source.className = "cascade-src";
    // One wrapper per label: directly inside a flex link every word would become its own
    // flex item, and flex containers drop the spaces between them ("Bookafreecall").
    const label = document.createElement("span");
    textNode.replaceWith(label);
    label.append(source);
    source.append(textNode);
  }

  buildChars(link);
  return true;
}

export default function CascadeLinks() {
  const pathname = usePathname();

  useEffect(() => {
    const observer = new MutationObserver((records) => {
      const touched = new Set<HTMLElement>();
      for (const record of records) {
        const source = (record.target.parentElement as HTMLElement | null)?.closest(
          ".cascade-src",
        );
        const link = source?.closest("a, button") as HTMLElement | null;
        if (link) touched.add(link);
      }
      touched.forEach((link) => buildChars(link));
    });
    observer.observe(document.body, { characterData: true, subtree: true });

    let timer: ReturnType<typeof setTimeout> | undefined;
    const scan = (attempt: number) => {
      let pending = false;
      document.querySelectorAll<HTMLElement>("a[href], button").forEach((link) => {
        if (!(link instanceof HTMLElement)) return; // <a> inside <svg>
        if (link.closest("[data-no-cascade]")) return;
        if (!wrapLink(link)) pending = true;
      });
      // Some sections hydrate after this effect runs; pick them up later.
      if (pending && attempt < RETRY_DELAYS.length) {
        timer = setTimeout(() => scan(attempt + 1), RETRY_DELAYS[attempt]);
      }
    };
    scan(0);

    // Fallback for links that hydrate after the last retry: wrap on first hover/focus.
    const onEnter = (event: Event) => {
      const link = (event.target as Element | null)?.closest?.("a[href], button");
      if (!(link instanceof HTMLElement)) return;
      if (link.closest("[data-no-cascade]")) return;
      wrapLink(link);
    };
    document.addEventListener("pointerover", onEnter, { passive: true });
    document.addEventListener("focusin", onEnter);

    return () => {
      observer.disconnect();
      clearTimeout(timer);
      document.removeEventListener("pointerover", onEnter);
      document.removeEventListener("focusin", onEnter);
    };
  }, [pathname]);

  return null;
}
