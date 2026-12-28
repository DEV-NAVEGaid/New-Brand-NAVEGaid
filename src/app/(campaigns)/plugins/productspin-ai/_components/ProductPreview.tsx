"use client";

import { useRef } from "react";
import Image from "next/image";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "@/lib/hooks/useInView";
import TextHighlight from "@/components/ui/TextHighlight";
import { useHighlightScrollTrigger } from "../_lib/useHighlightScrollTrigger";

export default function ProdspinProductPreview() {
  const sectionRef = useRef<HTMLElement>(null);
  const { ref: inViewRef, inView } = useInView({
    threshold: 0.1,
    triggerOnce: true,
  });

  useGSAP(
    () => {
      if (!inView || !sectionRef.current) return;

      gsap.from(offscreen("[data-pp-heading]"), {
        opacity: 0,
        y: 30,
        duration: 0.6,
        ease: "power3.out",
      });

      const cards = gsap.utils.toArray<HTMLElement>("[data-pp-card]");
      gsap.from(offscreen(cards), {
        opacity: 0,
        y: 60,
        duration: 0.8,
        stagger: 0.18,
        ease: "power3.out",
        delay: 0.15,
      });
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  useHighlightScrollTrigger(sectionRef);

  return (
    <section
      id="preview"
      className="py-16 md:py-24 bg-gray-50"
      ref={(el) => {
        sectionRef.current = el;
        inViewRef(el);
      }}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        {/* Title */}
        <div data-pp-heading className="text-center mb-16">
          <h2
            className="section-title mb-4 text-titleInk"
          >
            Turn one photo into more sales
          </h2>
          <p
            className="section-desc text-gray-600 max-w-xl mx-auto font-geist"
            style={{ fontWeight: 400 }}
          >
            Every photo you upload is a revenue opportunity. Brands using
            360° product views see up to{" "}
            <TextHighlight color="#99f6e4" bold>
              *35% higher add-to-cart rates
            </TextHighlight>{" "}
            and{" "}
            <TextHighlight color="#99f6e4" bold>
              *25% fewer returns
            </TextHighlight>
            .
          </p>
        </div>

        {/* Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 items-start">
          <PreviewCard
            badge="360° spin viewer"
            badgeColor="#6366f1"
            title="Manage 360° spins across your whole catalog"
            description="Browse your product list, filter what you need, and add or manage a 360° spin in one click."
          >
            <SpinViewerIllustration />
          </PreviewCard>

          <PreviewCard
            badge="AI image generation"
            badgeColor="#0d9488"
            title="Create 360° product views in minutes"
            description="Upload a single source image and ProductSpin AI generates all 16 frames automatically — ready to publish straight to your product page."
          >
            <AIGenerationIllustration />
          </PreviewCard>

          <PreviewCard
            badge="Analytics"
            badgeColor="#f59e0b"
            title="Track performance for every 360° product"
            description="See spin views, interaction rate, and tokens used at a glance — plus which products are converting best."
          >
            <AnalyticsIllustration />
          </PreviewCard>
        </div>

        <p
          className="mt-8 text-xs text-gray-400 font-geist"
          style={{ fontWeight: 400 }}
        >
          *Shopify / Business Dasher, 2025
        </p>
      </div>
    </section>
  );
}

/* ──────────────────────────────────────────
   Wrapper card
────────────────────────────────────────── */
function PreviewCard({
  badge,
  badgeColor,
  title,
  description,
  children,
}: {
  badge: string;
  badgeColor: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div data-pp-card className="flex flex-col gap-4 group">
      <div
        className="relative overflow-hidden rounded-xs border border-gray-200 shadow-md"
        style={{ height: 280, background: "#f8f8f6" }}
      >
        {children}
      </div>
      <div>
        <div className="flex items-center gap-2 mb-2">
          <span
            className="text-xs px-2.5 py-0.5 rounded-xs font-geist"
            style={{
              background: `${badgeColor}22`,
              color: badgeColor,
              fontWeight: 600,
              border: `1px solid ${badgeColor}44`,
            }}
          >
            {badge}
          </span>
        </div>
        <p
          className="text-bgDark mb-1.5 font-geist"
          style={{ fontWeight: 700, fontSize: 15 }}
        >
          {title}
        </p>
        <p
          className="text-gray-600 font-geist"
          style={{ fontSize: 13.5, lineHeight: 1.6 }}
        >
          {description}
        </p>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────
   Card 1 — AI Image Generation
   Mirrors the real "Generate 360° angles with AI"
   flow: 1 source image → 10 generated angles, 10 tokens.
────────────────────────────────────────── */
function AIGenerationIllustration() {
  // 16 frames to mirror the real "Frame slider preview".
  const frames = Array.from({ length: 16 });

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden"
      style={{
        fontFamily: "var(--font-geist), sans-serif",
        background: "#f8f8f6",
      }}
    >
      {/* Fake browser chrome — matching the other cards' chrome */}
      <div
        className="flex items-center gap-1.5 px-3 py-1.5 shrink-0"
        style={{ background: "#e8e8e4", borderBottom: "1px solid #d4d4d0" }}
      >
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: "#ff5f57" }}
        />
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: "#febc2e" }}
        />
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: "#28c840" }}
        />
        <div
          className="flex-1 mx-2 rounded-xs px-2 py-0.5 flex items-center gap-1"
          style={{ background: "#fff", border: "1px solid #d1d5db" }}
        >
          <span
            style={{ fontSize: 7.5, color: "#6b7280", fontFamily: "monospace" }}
          >
            admin.shopify.com / apps / prodspin / products / id / 123
          </span>
        </div>
      </div>

      <div className="flex-1 flex flex-col p-2.5 gap-2 overflow-hidden">
        {/* Source image row */}
        <div className="flex items-center gap-2">
          <div
            className="rounded-xs overflow-hidden shrink-0 relative"
            style={{
              width: 40,
              height: 40,
              border: "1.5px solid #5eead4",
            }}
          >
            <Image
              src="/prodspin-pictures/0.webp"
              alt="Source product image"
              fill
              sizes="40px"
              className="object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div style={{ fontSize: 8.5, color: "#111827", fontWeight: 600 }}>
              Green Dress
            </div>
            <div style={{ fontSize: 7.5, color: "#9ca3af" }}>
              17 images · 1 uploaded · 16 AI generated
            </div>
          </div>
        </div>

        {/* Frame slider preview label */}
        <div className="flex items-center justify-between">
          <span style={{ fontSize: 8, color: "#111827", fontWeight: 700 }}>
            Frame slider preview
          </span>
          <span
            className="px-1.5 py-0.5 rounded-xs"
            style={{
              fontSize: 6.5,
              background: "#ccfbf1",
              color: "#0f766e",
              border: "1px solid #5eead4",
              fontWeight: 600,
            }}
          >
            Clockwise
          </span>
        </div>

        {/* Generated frame grid */}
        <div className="grid grid-cols-8 gap-1 flex-1">
          {frames.map((_, i) => (
            <div
              key={i}
              className="relative w-full rounded-xs overflow-hidden"
              style={{
                aspectRatio: "1/1",
                border: "1px solid rgba(13,148,136,0.25)",
              }}
            >
              <Image
                src={`/prodspin-pictures/${i}.webp`}
                alt={`Generated frame ${i}`}
                fill
                sizes="40px"
                className="object-cover"
              />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between">
          <span style={{ fontSize: 7.5, color: "#9ca3af" }}>
            16 of 16 frames ready
          </span>
          <span
            className="px-2 py-1 rounded-xs"
            style={{
              fontSize: 7,
              background: "#111827",
              color: "#fff",
              fontWeight: 700,
            }}
          >
            View on Product Page
          </span>
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────
   Card 2 — 360° Spin Viewer
   Mirrors the storefront embed: drag-to-rotate
   viewer with Start / Front frame markers.
────────────────────────────────────────── */
function SpinViewerIllustration() {
  const products = [
    { name: "Blue Silk Tuxedo", file: "Blue Silk Tuxedo.webp", added: true },
    { name: "Snowboard", file: "Snowboard.webp", added: true },
    {
      name: "EWS Red and Gold Locomotive",
      file: "EWS Red and Gold Locomotive.webp",
      added: true,
    },
    {
      name: "Olive Green Jacket",
      file: "Olive Green Jacket.webp",
      added: false,
    },
    { name: "LED High Tops", file: "LED High Tops.webp", added: false },
  ];

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden"
      style={{
        fontFamily: "var(--font-geist), sans-serif",
        background: "#f8f8f6",
      }}
    >
      {/* Fake browser chrome */}
      <div
        className="flex items-center gap-1.5 px-3 py-1.5 shrink-0"
        style={{ background: "#e8e8e4", borderBottom: "1px solid #d4d4d0" }}
      >
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: "#ff5f57" }}
        />
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: "#febc2e" }}
        />
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: "#28c840" }}
        />
        <div
          className="flex-1 mx-2 rounded-xs px-2 py-0.5 flex items-center gap-1"
          style={{ background: "#fff", border: "1px solid #d1d5db" }}
        >
          <span
            style={{ fontSize: 7.5, color: "#6b7280", fontFamily: "monospace" }}
          >
            admin.shopify.com / apps / prodspin / products
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-hidden flex flex-col p-2.5 gap-1.5">
        {/* Page heading */}
        <div>
          <div style={{ fontSize: 10, color: "#111827", fontWeight: 700 }}>
            Add 360° spin to your product
          </div>
          <div style={{ fontSize: 6.5, color: "#9ca3af", marginTop: 1 }}>
            Use ProductSpin AI to make your products more engaging for
            customers.
          </div>
        </div>

        {/* Filter bar */}
        <div className="flex items-center gap-1 shrink-0">
          <div
            className="flex-1 rounded-xs px-1.5"
            style={{
              background: "#fff",
              border: "1px solid #e5e7eb",
              height: 18,
              display: "flex",
              alignItems: "center",
            }}
          >
            <span style={{ fontSize: 6.5, color: "#9ca3af", lineHeight: 1 }}>
              Filter items
            </span>
          </div>
          <div
            className="rounded-xs px-1.5"
            style={{
              background: "#fff",
              border: "1px solid #e5e7eb",
              height: 18,
              display: "flex",
              alignItems: "center",
            }}
          >
            <span style={{ fontSize: 6, color: "#6b7280", lineHeight: 1 }}>
              360° spin
            </span>
          </div>
        </div>

        {/* Product list */}
        <div
          className="rounded-xs flex-1 overflow-hidden flex flex-col"
          style={{ background: "#fff", border: "1px solid #e5e7eb" }}
        >
          {products.map((p, i) => (
            <div
              key={p.name}
              className="flex items-center justify-between gap-2 px-2 py-1"
              style={{
                borderBottom:
                  i === products.length - 1 ? "none" : "1px solid #f3f4f6",
              }}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <div
                  className="rounded-xs overflow-hidden relative shrink-0"
                  style={{ width: 16, height: 16 }}
                >
                  <Image
                    src={encodeURI(`/prodspin-pictures/${p.file}`)}
                    alt={p.name}
                    fill
                    sizes="16px"
                    className="object-cover"
                  />
                </div>
                <span
                  className="truncate"
                  style={{ fontSize: 7.5, color: "#111827", fontWeight: 500 }}
                >
                  {p.name}
                </span>
              </div>
              {p.added ? (
                <span
                  className="px-1.5 py-0.5 rounded-xs shrink-0"
                  style={{
                    fontSize: 6,
                    background: "#f3f4f6",
                    color: "#374151",
                    border: "1px solid #e5e7eb",
                    fontWeight: 600,
                  }}
                >
                  Manage 360° Product
                </span>
              ) : (
                <span
                  className="px-1.5 py-0.5 rounded-xs shrink-0"
                  style={{
                    fontSize: 6,
                    background: "#111827",
                    color: "#fff",
                    fontWeight: 600,
                  }}
                >
                  Add 360° Product
                </span>
              )}
            </div>
          ))}
        </div>

        <span style={{ fontSize: 6.5, color: "#9ca3af", textAlign: "center" }}>
          Showing 1–10 of 24 products
        </span>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────
   Card 3 — Analytics Dashboard
   Mirrors /app/analytics: stat tiles +
   "Top Products by Spin Views" list.
────────────────────────────────────────── */
function AnalyticsIllustration() {
  const stats = [
    { label: "Products with 360°", value: "24" },
    { label: "Spin Views", value: "1,204" },
    { label: "Interaction Rate", value: "68%" },
    { label: "Tokens Used", value: "340" },
  ];

  const topProducts = [
    { rank: 1, name: "Leather Sneaker", views: "312", rate: "92%" },
    { rank: 2, name: "Ceramic Mug", views: "190", rate: "81%" },
    { rank: 3, name: "Canvas Tote", views: "144", rate: "77%" },
  ];

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden"
      style={{
        fontFamily: "var(--font-geist), sans-serif",
        background: "#f8f8f6",
      }}
    >
      {/* Fake browser chrome */}
      <div
        className="flex items-center gap-1.5 px-3 py-1.5 shrink-0"
        style={{ background: "#e8e8e4", borderBottom: "1px solid #d4d4d0" }}
      >
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: "#ff5f57" }}
        />
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: "#febc2e" }}
        />
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: "#28c840" }}
        />
        <div
          className="flex-1 mx-2 rounded-xs px-2 py-0.5 flex items-center gap-1"
          style={{ background: "#fff", border: "1px solid #d1d5db" }}
        >
          <span
            style={{ fontSize: 7.5, color: "#6b7280", fontFamily: "monospace" }}
          >
            admin.shopify.com / apps / prodspin / analytics
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-hidden flex flex-col p-2 gap-1.5">
        {/* Page title */}
        <div className="flex items-center justify-between">
          <span style={{ fontSize: 10.5, color: "#111827", fontWeight: 700 }}>
            Analytics
          </span>
          <span
            className="px-1.5 py-0.5 rounded-xs"
            style={{
              fontSize: 7,
              background: "#fef3c7",
              color: "#92400e",
              border: "1px solid #fde68a",
              fontWeight: 600,
            }}
          >
            This month
          </span>
        </div>

        {/* Stat tiles */}
        <div className="grid grid-cols-2 gap-1.5">
          {stats.map((s) => (
            <div
              key={s.label}
              className="rounded-xs px-2 py-1.5"
              style={{ background: "#fff", border: "1px solid #e5e7eb" }}
            >
              <div style={{ fontSize: 12, color: "#111827", fontWeight: 700 }}>
                {s.value}
              </div>
              <div style={{ fontSize: 7, color: "#9ca3af", fontWeight: 500 }}>
                {s.label}
              </div>
            </div>
          ))}
        </div>

        {/* Top products list */}
        <div
          className="rounded-xs flex-1 overflow-hidden flex flex-col"
          style={{ background: "#fff", border: "1px solid #e5e7eb" }}
        >
          <div
            className="px-2 py-1.5"
            style={{ borderBottom: "1px solid #f3f4f6" }}
          >
            <span style={{ fontSize: 8, color: "#374151", fontWeight: 700 }}>
              Top Products by Spin Views
            </span>
          </div>
          <div className="flex-1 flex flex-col justify-center gap-1.5 px-2 py-1">
            {topProducts.map((p) => (
              <div
                key={p.rank}
                className="flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span style={{ fontSize: 7.5, color: "#9ca3af" }}>
                    #{p.rank}
                  </span>
                  <span
                    className="truncate"
                    style={{ fontSize: 8.5, color: "#111827", fontWeight: 500 }}
                  >
                    {p.name}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span style={{ fontSize: 7.5, color: "#6b7280" }}>
                    {p.views} views
                  </span>
                  <span
                    className="px-1.5 py-0.5 rounded-xs"
                    style={{
                      fontSize: 7,
                      background: "#dcfce7",
                      color: "#15803d",
                      fontWeight: 700,
                    }}
                  >
                    {p.rate}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
