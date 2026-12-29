"use client";

import { useRef, useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePricingWizard } from "@/hooks/usePricingWizard";
import type { PlatformId } from "@/lib/data/pricing-wizard";
import {
  ADDITIONAL_PAGE_OPTIONS,
  ADDON_OPTIONS,
  CALCULATOR_CONFIG,
  WIX_TIERS,
} from "@/lib/data/pricing-wizard";
import dynamic from "next/dynamic";
import { PlatformSelection } from "./PlatformSelection";
import { PlatformFeatures } from "./PlatformFeatures";
import { EstimatePanel } from "./EstimatePanel";
import { PricingStickyBar } from "./PricingStickyBar";
import type { ChatMessage, EstimateData } from "@/lib/actions/estimatorChat";
import { useRecaptcha } from "@/components/providers/RecaptchaProvider";
import { getEstimatorSessionId } from "@/lib/utils/estimatorSession";
import { SectionHead, splitStep, stepLabel } from "./ui";
import { themeVars } from "./platformTheme";
import { SELECT_PLATFORM_EVENT } from "./HeroPlanButton";
import { cn } from "@/lib/utils/cn";

const PlatformTiers = dynamic(
  () => import("./PlatformTiers").then((m) => ({ default: m.PlatformTiers })),
  { loading: () => <div className="min-h-[400px]" /> },
);

const EstimateChat = dynamic(() => import("./EstimateChat"), {
  loading: () => <div className="min-h-[500px]" />,
});

const PricingCalculatorWizard = dynamic(
  () =>
    import("./PricingCalculatorWizard").then((m) => ({
      default: m.PricingCalculatorWizard,
    })),
  { loading: () => <div className="min-h-[600px]" /> },
);

const LeadForm = dynamic(
  () => import("./LeadForm").then((m) => ({ default: m.LeadForm })),
  { loading: () => <div className="min-h-[400px]" /> },
);

export function PricingWizard() {
  const locale = useLocale();
  const t = useTranslations("PricingWizard.custom");
  const wizard = usePricingWizard();
  const { execute: executeRecaptcha } = useRecaptcha();
  const [chatDescription, setChatDescription] = useState("");
  const [estimate, setEstimate] = useState<EstimateData | null>(null);
  const [leadFormInView, setLeadFormInView] = useState(false);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
  const [leadFormRequested, setLeadFormRequested] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[] | undefined>(
    undefined,
  );
  // Increments every time a "go to lead form" CTA is clicked. A useEffect
  // watches this and runs scrollIntoView once the section has actually
  // committed to the DOM — more reliable than a fixed setTimeout when
  // LeadForm is being lazy-loaded on slower mobile connections.
  const [scrollLeadFormToken, setScrollLeadFormToken] = useState(0);

  // Refs for auto-scroll
  const platformRef = useRef<HTMLDivElement>(null);
  const step2Ref = useRef<HTMLDivElement>(null);
  const step3Ref = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const leadFormRef = useRef<HTMLDivElement>(null);

  // Hide the mobile price bar once the LeadForm scrolls into view. Re-run
  // when the form is revealed (conditionally rendered) so the observer
  // attaches to the freshly-mounted section.
  useEffect(() => {
    const el = leadFormRef.current;
    if (!el) {
      setLeadFormInView(false);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => setLeadFormInView(entry.isIntersecting),
      { rootMargin: "0px 0px -20% 0px", threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [wizard.selectedPlatform, leadFormRequested]);

  // Sticky price bar is only for flows with a calculator (Shopify/WordPress).
  // Wix and Custom Code have their own dedicated summary UIs and don't need it.
  useEffect(() => {
    if (!wizard.selectedPlatform || !wizard.hasCalculator) {
      setShowStickyBar(false);
      return;
    }
    const el = platformRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => setShowStickyBar(!entry.isIntersecting),
      { threshold: 0, rootMargin: "0px 0px -10% 0px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [wizard.selectedPlatform, wizard.hasCalculator]);


  const scrollTo = useCallback((ref: React.RefObject<HTMLDivElement | null>) => {
    setTimeout(() => {
      ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      // After scroll completes, move focus to the section heading for keyboard users
      setTimeout(() => {
        const heading = ref.current?.querySelector("h2");
        if (heading) {
          heading.setAttribute("tabindex", "-1");
          heading.focus({ preventScroll: true });
        }
      }, 500);
    }, 300);
  }, []);

  // Reveals the lead form section (if not already shown) and scrolls to it.
  // Used by every "continue to quote" CTA so the form feels like an
  // onboarding step that unlocks after the previous one.
  const revealLeadForm = useCallback(() => {
    setLeadFormRequested(true);
    setScrollLeadFormToken((t) => t + 1);
  }, []);

  // Scroll once the section has actually committed to the DOM. Double rAF
  // gives React a chance to mount the dynamically-imported LeadForm placeholder
  // before we measure; without this the scroll can no-op on slow mobile.
  useEffect(() => {
    if (scrollLeadFormToken === 0) return;
    const r1 = requestAnimationFrame(() => {
      const r2 = requestAnimationFrame(() => {
        leadFormRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
        setTimeout(() => {
          const heading = leadFormRef.current?.querySelector("h2");
          if (heading instanceof HTMLElement) {
            heading.setAttribute("tabindex", "-1");
            heading.focus({ preventScroll: true });
          }
        }, 500);
      });
      // Cleanup ref captured by closure
      return () => cancelAnimationFrame(r2);
    });
    return () => cancelAnimationFrame(r1);
  }, [scrollLeadFormToken]);

  const handlePlatformSelect = useCallback(
    (id: PlatformId) => {
      setChatDescription("");
      setLeadFormRequested(false);
      wizard.selectPlatform(id);
      setTimeout(() => {
        step2Ref.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 300);
    },
    [wizard],
  );

  // Hero plan cards pick a platform without a shared parent: they fire an event we answer here.
  useEffect(() => {
    const onSelect = (e: Event) => {
      const id = (e as CustomEvent<PlatformId>).detail;
      if (id) handlePlatformSelect(id);
    };
    window.addEventListener(SELECT_PLATFORM_EVENT, onSelect);
    return () => window.removeEventListener(SELECT_PLATFORM_EVENT, onSelect);
  }, [handlePlatformSelect]);

  const handleStep2Continue = useCallback(() => {
    if (wizard.hasCalculator) {
      scrollTo(step3Ref);
    } else {
      revealLeadForm();
    }
  }, [wizard.hasCalculator, scrollTo, revealLeadForm]);

  const handleCalculatorContinue = useCallback(() => {
    revealLeadForm();
  }, [revealLeadForm]);

  const buildFallbackSummary = useCallback(
    (messages: ChatMessage[] | undefined, est: EstimateData | null): string => {
      const userMsgs = (messages ?? [])
        .filter((m) => m.role === "user")
        .map((m) => m.content.trim())
        .filter(Boolean);
      const parts: string[] = [];
      if (userMsgs.length > 0) {
        parts.push("What I want to build:\n" + userMsgs.join("\n\n"));
      }
      if (est && est.assumptions.length > 0) {
        parts.push(
          "Project details from our chat:\n" +
            est.assumptions.map((a) => `• ${a}`).join("\n"),
        );
      }
      return parts.join("\n\n");
    },
    [],
  );

  const handleProjectDefined = useCallback(async () => {
    const messages = chatMessages;

    // Reveal + scroll immediately so the user sees the form unlock on tap.
    // The previous implementation awaited recaptcha (~3s) + the summary fetch
    // before revealing, which on mobile felt like the button was broken.
    // The AI-generated description fills in async; until then we show the
    // fallback summary so the textarea is never empty.
    if (messages && messages.length > 0) {
      setChatDescription(buildFallbackSummary(messages, estimate));
    }
    revealLeadForm();

    if (!messages || messages.length === 0) return;

    setIsGeneratingSummary(true);
    try {
      const recaptchaToken = await executeRecaptcha("estimator_summary");
      const res = await fetch("/api/estimator/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages,
          locale,
          sessionId: getEstimatorSessionId(),
          recaptchaToken,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as { summary?: string };
        if (data.summary && data.summary.trim()) {
          setChatDescription(data.summary.trim());
        }
      }
    } catch {
      // Fallback summary already set above; nothing to do.
    } finally {
      setIsGeneratingSummary(false);
    }
  }, [
    chatMessages,
    estimate,
    locale,
    executeRecaptcha,
    buildFallbackSummary,
    revealLeadForm,
  ]);

  // Build wizard summary for the lead form submission
  const buildWizardSummary = (): string => {
    const parts: string[] = [];

    if (wizard.selectedPlatform) {
      parts.push(`Platform: ${wizard.selectedPlatform}`);
    }

    if (wizard.selectedPlatform === "wix") {
      const tier = WIX_TIERS.find((option) => option.id === wizard.wixTier);
      if (tier) parts.push(`Wix Tier: ${tier.name} (€${tier.price})`);
    }

    if (
      wizard.selectedPlatform === "shopify" ||
      wizard.selectedPlatform === "wordpress"
    ) {
      const config = CALCULATOR_CONFIG[wizard.selectedPlatform];
      parts.push(`Base Package: €${config.basePrice}`);

      if (wizard.additionalPages.length > 0) {
        const pageLabels = wizard.additionalPages
          .map(
            (id) =>
              ADDITIONAL_PAGE_OPTIONS.find((p) => p.id === id)?.label ?? id,
          )
          .join(", ");
        parts.push(`Additional Pages: ${pageLabels}`);
      }

      if (wizard.productImportCount > 0) {
        parts.push(`Product Import: ${wizard.productImportCount} products`);
      }

      if (wizard.pluginSetupCount > 0) {
        parts.push(`Plugin Setup: ${wizard.pluginSetupCount} plugins`);
      }

      if (wizard.selectedAddons.length > 0) {
        const addonLabels = wizard.selectedAddons
          .map((id) => ADDON_OPTIONS.find((a) => a.id === id)?.label ?? id)
          .join(", ");
        parts.push(`Add-ons: ${addonLabels}`);
      }
    }

    if (wizard.estimatedPrice > 0) {
      parts.push(`Estimated Total: €${wizard.estimatedPrice}`);
    }

    return parts.join("\n");
  };

  return (
    <div style={themeVars(wizard.selectedPlatform)}>
      {/* Step 1: Platform Selection */}
      <section
        ref={platformRef}
        id="platform"
        className="py-20 md:py-28 px-page-9 bg-white scroll-mt-24"
      >
        <PlatformSelection
          selectedPlatform={wizard.selectedPlatform}
          onSelect={handlePlatformSelect}
        />
      </section>

      {/* Step 2: Platform-specific content */}
      {wizard.selectedPlatform && wizard.selectedPlatform !== "custom" && (
        <section
          ref={step2Ref}
          className={cn(
            "py-20 md:py-28 px-page-9 border-t border-black/10 scroll-mt-24",
            wizard.selectedPlatform === "wix"
              ? "bg-[radial-gradient(ellipse_at_top,#EDF3FF_0%,#FBF7F2_55%,#FDF3E7_100%)]"
              : "bg-white",
          )}
        >
          <div>
            {(wizard.selectedPlatform === "shopify" ||
              wizard.selectedPlatform === "wordpress") && (
              <PlatformFeatures
                // Remount per platform: the selected feature index of one list may not exist in the other.
                key={wizard.selectedPlatform}
                platformId={wizard.selectedPlatform}
                onContinue={handleStep2Continue}
              />
            )}

            {wizard.selectedPlatform === "wix" && (
              <PlatformTiers
                selectedTier={wizard.wixTier}
                onSelectTier={wizard.selectWixTier}
                onContinue={handleStep2Continue}
              />
            )}
          </div>
        </section>
      )}

      {/* Step 2 for Custom Code: AI Chat + Estimate Panel */}
      {wizard.selectedPlatform === "custom" && (
        <section
          ref={step2Ref}
          className="py-20 md:py-28 pb-32 lg:pb-28 px-page-9 bg-white border-t border-black/10 scroll-mt-24"
        >
          <div className="mx-auto max-w-[1440px]">
            <SectionHead
              label={stepLabel(locale, t("title")) ?? t("assistant")}
              title={splitStep(t("title")).text}
              aside={<p className="section-desc">{t("subtitle")}</p>}
            />

            {/* Two-column layout: chat (left) + estimate panel (right) */}
            <div className="mt-10 grid gap-6 md:mt-14 lg:grid-cols-12 lg:items-start lg:gap-8">
              {/* Chat card */}
              <div
                className="flex w-full flex-col overflow-hidden border border-black/10 bg-[#FAFAFA] lg:col-span-7"
                style={{ height: "560px" }}
              >
                {/* Chat header */}
                <div className="flex items-center justify-between gap-3 border-b border-black/10 bg-white px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center bg-[var(--pf-ink,#0D1F1F)] text-[#FAFAFA]">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                    <p className="font-outfit text-base font-light text-[#171719]">{t("assistant")}</p>
                  </div>
                  <p className="flex items-center gap-2 font-geist text-[11px] uppercase tracking-[0.12em] text-black/45">
                    <span className="inline-block h-1.5 w-1.5 animate-pulse bg-[var(--pf-accent,#10b981)]" />
                    {t("ready")}
                  </p>
                </div>
                {/* Chat body */}
                <EstimateChat
                  initialMessages={chatMessages}
                  onMessagesChange={setChatMessages}
                  onEstimateUpdate={setEstimate}
                />
              </div>

              {/* Estimate panel */}
              <div className="w-full lg:sticky lg:top-24 lg:col-span-5">
                <EstimatePanel
                  estimate={estimate}
                  isGenerating={isGeneratingSummary}
                  onContinue={handleProjectDefined}
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Step 3: Calculator (Shopify/WordPress only) */}
      {wizard.hasCalculator && (
        <section
          ref={step3Ref}
          id="calculator"
          className="py-20 md:py-28 pb-32 lg:pb-28 px-page-9 bg-white border-t border-black/10 scroll-mt-24"
        >
          <div>
            <PricingCalculatorWizard
              platformId={
                wizard.selectedPlatform as "shopify" | "wordpress"
              }
              additionalPages={wizard.additionalPages}
              productImportCount={wizard.productImportCount}
              pluginSetupCount={wizard.pluginSetupCount}
              selectedAddons={wizard.selectedAddons}
              estimatedPrice={wizard.estimatedPrice}
              summaryRef={summaryRef}
              onTogglePage={wizard.toggleAdditionalPage}
              onProductImportChange={wizard.setProductImportCount}
              onPluginSetupChange={wizard.setPluginSetupCount}
              onToggleAddon={wizard.toggleAddon}
              onContinue={handleCalculatorContinue}
            />
          </div>
        </section>
      )}

      {/* Step 4: Lead Form — revealed by "continue" CTAs from earlier steps */}
      {wizard.selectedPlatform && leadFormRequested && (
        <section
          ref={leadFormRef}
          className={cn(
            "py-20 md:py-28 px-page-9 scroll-mt-24",
            wizard.selectedPlatform === "wix"
              ? "bg-white border-t border-black/10"
              : "bg-[var(--pf-ink,#0D1F1F)]",
          )}
        >
          <LeadForm
            light={wizard.selectedPlatform === "wix"}
            platformId={wizard.selectedPlatform}
            estimatedPrice={wizard.estimatedPrice}
            wizardSummary={buildWizardSummary()}
            prefillDescription={
              wizard.selectedPlatform === "custom"
                ? chatDescription
                : undefined
            }
            bookingHref={`/${locale}/booking?source=pricing-leadform&type=cta`}
            aiEstimate={
              wizard.selectedPlatform === "custom" && estimate
                ? {
                    lowEstimate: estimate.lowEstimate,
                    highEstimate: estimate.highEstimate,
                    timeRangeLow: estimate.timeRangeLow,
                    timeRangeHigh: estimate.timeRangeHigh,
                    confidence: estimate.confidence,
                    assumptions: estimate.assumptions,
                  }
                : undefined
            }
            chatTranscript={
              wizard.selectedPlatform === "custom" &&
              chatMessages &&
              chatMessages.length > 0
                ? chatMessages
                    .map(
                      (m) =>
                        `${m.role === "user" ? "Visitor" : "Assistant"}: ${m.content}`,
                    )
                    .join("\n\n")
                : undefined
            }
          />
        </section>
      )}

      {/* Mobile sticky price bar (boss's design) */}
      <PricingStickyBar
        isVisible={showStickyBar}
        atLeadForm={leadFormInView}
        selectedPlatform={wizard.selectedPlatform}
        hasCalculator={wizard.hasCalculator}
        estimatedPrice={wizard.estimatedPrice}
        additionalPages={wizard.additionalPages}
        productImportCount={wizard.productImportCount}
        pluginSetupCount={wizard.pluginSetupCount}
        selectedAddons={wizard.selectedAddons}
        wixTier={wizard.wixTier}
        estimateRange={
          wizard.selectedPlatform === "custom" && estimate
            ? { low: estimate.lowEstimate, high: estimate.highEstimate }
            : undefined
        }
        onContinue={() => {
          // Scroll to whichever upcoming section is below the viewport midpoint.
          // If all prior sections are above, reveal + scroll to the lead form.
          const mid = window.innerHeight * 0.5;
          const top = (el: HTMLElement | null) =>
            el?.getBoundingClientRect().top ?? Infinity;
          if (top(step2Ref.current) > mid) {
            step2Ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            return;
          }
          if (wizard.hasCalculator && top(step3Ref.current) > mid) {
            step3Ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            return;
          }
          if (summaryRef.current && top(summaryRef.current) > mid) {
            summaryRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
            return;
          }
          revealLeadForm();
        }}
      />
    </div>
  );
}
