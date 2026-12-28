"use client";

import { useState, useEffect } from "react";
import { ArrowUp } from "lucide-react";
import { useTranslations } from "next-intl";

export default function ScrollToTop() {
  const tA = useTranslations("A11y");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 600);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (!visible) return null;

  return (
    <button
      onClick={scrollToTop}
      aria-label={tA("scrollToTop")}
      className="fixed bottom-24 right-6 z-50 w-11 h-11 rounded-full bg-accentBlue text-white shadow-lg flex items-center justify-center hover:bg-accentBlue/90 transition-all duration-200 hover:scale-105"
    >
      <ArrowUp className="w-5 h-5" />
    </button>
  );
}
