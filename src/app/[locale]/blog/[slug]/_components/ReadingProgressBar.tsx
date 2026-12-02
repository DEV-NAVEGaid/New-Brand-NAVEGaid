"use client";

import { useState, useEffect } from "react";

export default function ReadingProgressBar() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let rafId: number;

    const handleScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const content = document.getElementById("article-content");
        let percent: number;

        if (content) {
          const rect = content.getBoundingClientRect();
          const contentTop = rect.top + window.scrollY;
          const scrolled = window.scrollY - contentTop;
          percent = rect.height > 0 ? (scrolled / rect.height) * 100 : 0;
        } else {
          const docHeight = document.documentElement.scrollHeight - window.innerHeight;
          percent = docHeight > 0 ? (window.scrollY / docHeight) * 100 : 0;
        }

        setProgress(Math.min(100, Math.max(0, percent)));
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      className="fixed top-0 left-0 w-full h-[3px] bg-accentBlue z-modal"
      style={{
        transform: `scaleX(${progress / 100})`,
        transformOrigin: "left",
        willChange: "transform",
      }}
    />
  );
}
