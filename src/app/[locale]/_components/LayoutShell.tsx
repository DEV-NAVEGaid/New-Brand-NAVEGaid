"use client";

import { useSelectedLayoutSegments } from "next/navigation";
import { useTranslations } from "next-intl";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import LanguageBanner from "@/components/layout/LanguageBanner";
import ProgressiveBlur from "@/components/layout/ProgressiveBlur";
import SmoothScroll from "@/components/layout/SmoothScroll";
import IntroPreloader from "./IntroPreloader";
import PageCurtain from "./PageCurtain";
import CascadeLinks from "./CascadeLinks";
import { RecaptchaProvider } from "@/components/providers/RecaptchaProvider";
import { ChatbotBubble } from "@/components/chatbot/ChatbotBubble";

export default function LayoutShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const segments = useSelectedLayoutSegments();
  const tA = useTranslations("A11y");

  // The admin area and the embedded Shopify app (framed by Shopify admin) render without site chrome.
  if (segments[0] === "admin" || segments.slice(0, 3).join("/") === "apps/shopify-qa-scanner/app") {
    return <>{children}</>;
  }

  return (
    <>
      <a
        href="#content"
        data-no-cascade
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-10001 focus:bg-bgDark focus:px-5 focus:py-3 focus:font-geist focus:text-sm focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-accentBlue"
      >
        {tA("skipToContent")}
      </a>
      <IntroPreloader />
      <PageCurtain />
      <CascadeLinks />
      <RecaptchaProvider>
        <Header />
        <LanguageBanner />
        <SmoothScroll>
          <div id="content" tabIndex={-1} className="outline-none">
            {children}
          </div>
          <Footer />
        </SmoothScroll>
        {/* Below the pricing sticky bar (z-40) and chatbot (z-overlay), above page content. */}
        <ProgressiveBlur edge="bottom" className="fixed inset-x-0 bottom-0 z-30 h-[76px]" />
        <ChatbotBubble />
      </RecaptchaProvider>
    </>
  );
}
