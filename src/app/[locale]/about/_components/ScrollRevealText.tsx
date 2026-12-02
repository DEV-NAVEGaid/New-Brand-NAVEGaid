"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "@/lib/utils/animation";
import { cn } from "@/lib/utils/cn";

interface ScrollRevealTextProps {
  text: string;
  /** How many leading words start (and stay) fully dark. */
  leadWords?: number;
  className?: string;
  as?: "p" | "h2";
}

/** Words fade from muted grey to ink as the paragraph scrolls through the viewport. */
export default function ScrollRevealText({
  text,
  leadWords = 0,
  className,
  as: Tag = "p",
}: ScrollRevealTextProps) {
  const ref = useRef<HTMLParagraphElement & HTMLHeadingElement>(null);
  const words = text.split(" ");

  useGSAP(
    () => {
      const targets = ref.current?.querySelectorAll<HTMLElement>("[data-reveal]");
      if (!targets?.length) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      gsap.fromTo(
        targets,
        { opacity: 0.22 },
        {
          opacity: 1,
          ease: "none",
          stagger: 0.1,
          scrollTrigger: {
            trigger: ref.current,
            start: "top 85%",
            end: "bottom 45%",
            scrub: true,
          },
        },
      );
    },
    { scope: ref },
  );

  return (
    <Tag ref={ref} className={cn("text-[#242424]", className)}>
      {words.map((word, i) => (
        <span key={i} data-reveal={i >= leadWords ? "" : undefined}>
          {word}
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
    </Tag>
  );
}
