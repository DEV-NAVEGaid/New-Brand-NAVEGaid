import Image from "next/image";
import { Fragment, type CSSProperties } from "react";
import styles from "./IntroPreloader.module.css";

const BLINDS = 15;

// Brand line, one word per span so the words can arrive one after another.
const WORDS = "Good Technology Should Make Business Easier.".split(" ");

// Runs while the HTML is parsed, before the panel can paint: the panel is hidden by default and
// only the first page load of a visit turns it on. If storage throws there is no way to tell, so
// the intro stays off. Navigations inside the app never run it, so it cannot replay there.
const PLAY_ONCE = `try{if(!sessionStorage.getItem("navegaid:intro")){sessionStorage.setItem("navegaid:intro","1");document.currentScript.parentElement.setAttribute("data-play","")}}catch(e){}`;

export default function IntroPreloader() {
  return (
    // suppressHydrationWarning: the script adds data-play before React hydrates.
    <div aria-hidden className={styles.panel} suppressHydrationWarning>
      {/* Plain text on the client: React never runs scripts it renders there, and warns about them. */}
      <script
        type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: PLAY_ONCE }}
      />
      <div className={styles.blinds}>
        {Array.from({ length: BLINDS }, (_, i) => (
          <div key={i} className={styles.blind} style={{ "--i": BLINDS - 1 - i } as CSSProperties} />
        ))}
      </div>
      <div className={styles.content}>
        <div className={styles.mark}>
          {/* Lazy, so page loads that skip the intro do not fetch it for this panel. */}
          <Image
            src="/navegaid-shopify-plus-ecommerce-agency-logo.svg"
            alt=""
            fill
            sizes="6.25rem"
            className="object-contain"
          />
        </div>
        <p className="flex gap-[0.6em] font-geist-mono font-normal uppercase tracking-[-0.02em] text-[clamp(0.6rem,2.2vw,1.75rem)] leading-none text-bgDark whitespace-nowrap">
          {WORDS.map((word, i) => (
            // The space is for readers of the HTML; the flex gap sets the visible one.
            <Fragment key={i}>
              <span className={styles.word} style={{ "--w": i } as CSSProperties}>
                {word}
              </span>{" "}
            </Fragment>
          ))}
        </p>
      </div>
    </div>
  );
}
