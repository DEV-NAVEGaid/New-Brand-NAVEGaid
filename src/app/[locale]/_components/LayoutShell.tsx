"use client";

import { useSelectedLayoutSegments } from "next/navigation";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import ProgressiveBlur from "@/components/layout/ProgressiveBlur";
import SmoothScroll from "@/components/layout/SmoothScroll";
import IntroPreloader from "./IntroPreloader";
import PageCurtain from "./PageCurtain";
import CascadeLinks from "./CascadeLinks";
import { RecaptchaProvider } from "@/components/providers/RecaptchaProvider";
import { PerformanceModeProvider } from "@/contexts/PerformanceModeContext";
import { ChatbotBubble } from "@/components/chatbot/ChatbotBubble";

export default function LayoutShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const segments = useSelectedLayoutSegments();

  // The admin area and the embedded Shopify app (framed by Shopify admin) render without site chrome.
  if (segments[0] === "admin" || segments.slice(0, 3).join("/") === "apps/shopify-qa-scanner/app") {
    return <>{children}</>;
  }

  return (
    <>
      <IntroPreloader />
      <PageCurtain />
      <CascadeLinks />
      <RecaptchaProvider>
        <PerformanceModeProvider>
          <Header />
          <SmoothScroll>
            {children}
            <Footer />
          </SmoothScroll>
          {/* Below the pricing sticky bar (z-40) and chatbot (z-overlay), above page content. */}
          <ProgressiveBlur edge="bottom" className="fixed inset-x-0 bottom-0 z-30 h-[76px]" />
          <ChatbotBubble />
        </PerformanceModeProvider>
      </RecaptchaProvider>
    </>
  );
}
