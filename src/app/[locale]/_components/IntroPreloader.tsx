import Image from "next/image";
import type { CSSProperties } from "react";

// 15 slats over a full-height panel ≈ the 64px slat of motion.dev's "curtains: blinds".
const BLINDS = 15;

// Brand line, one word per span so the words can arrive one after another.
const WORDS = "Good Technology Should Make Business Easier.".split(" ");

// First-paint intro: the mark rises in alone and leaves, then the words (Geist Mono)
// arrive one by one in the same spot, then
// the white slats scale shut like venetian blinds to uncover the page, bottom slat
// first. Pure CSS (globals.css .intro-*) so the panel is opaque from the first paint —
// no flash of the page while React hydrates — and it hides itself with visibility, so
// nothing is left to block clicks or scrolling. Mounted in LayoutShell, which persists
// across client navigations: it plays once per full page load, not on every route
// change.
export default function IntroPreloader() {
  return (
    <div
      aria-hidden
      className="intro-panel fixed inset-0 z-[10000] flex items-center justify-center px-6 text-center"
    >
      <div className="intro-blinds absolute inset-0 flex flex-col">
        {Array.from({ length: BLINDS }, (_, i) => (
          <div
            key={i}
            className="intro-blind flex-1 bg-white"
            style={{ "--i": BLINDS - 1 - i } as CSSProperties}
          />
        ))}
      </div>
      {/* Mark and tagline share one grid cell: the mark plays alone, leaves, then the
          words arrive in the same spot. */}
      <div className="intro-content relative grid place-items-center">
        <div className="intro-mark relative w-[6.25rem] aspect-[2/1] [grid-area:1/1]">
          <Image
            src="/navegaid-shopify-plus-ecommerce-agency-logo.svg"
            alt=""
            fill
            priority
            sizes="6.25rem"
            className="object-contain"
          />
        </div>
        <p className="intro-tagline flex gap-[0.6em] [grid-area:1/1] font-geist-mono font-normal uppercase tracking-[-0.02em] text-[clamp(0.6rem,2.2vw,1.75rem)] leading-none text-bgDark whitespace-nowrap">
          {WORDS.map((word, i) => (
            <span
              key={i}
              className="intro-word"
              style={{ "--w": i } as CSSProperties}
            >
              {word}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
