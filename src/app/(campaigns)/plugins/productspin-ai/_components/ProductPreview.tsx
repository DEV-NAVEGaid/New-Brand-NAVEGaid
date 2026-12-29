"use client";

import { useRef } from "react";
import Image from "next/image";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "@/lib/hooks/useInView";
import TextHighlight from "@/components/ui/TextHighlight";
import { useHighlightScrollTrigger } from "../_lib/useHighlightScrollTrigger";
import { useTx } from "../_lib/locale";

export default function ProdspinProductPreview() {
  const tx = useTx();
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
            {tx({ en: "Turn one photo into more sales", de: "Aus einem Foto werden mehr Verkäufe" })}
          </h2>
          <p
            className="section-desc text-gray-600 max-w-xl mx-auto font-geist"
            style={{ fontWeight: 400 }}
          >
            {tx({ en: "Every photo you upload is a revenue opportunity. Brands using 360° product views see up to", de: "Jedes Foto, das Sie hochladen, kann Umsatz bringen. Marken mit 360°-Produktansichten verzeichnen bis zu" })}{" "}
            <TextHighlight color="#99f6e4" bold>
              {tx({ en: "*35% higher add-to-cart rates", de: "*35 % mehr Warenkorb-Klicks" })}
            </TextHighlight>{" "}
            {tx({ en: "and", de: "und" })}{" "}
            <TextHighlight color="#99f6e4" bold>
              {tx({ en: "*25% fewer returns", de: "*25 % weniger Retouren" })}
            </TextHighlight>
            .
          </p>
        </div>

        {/* Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 items-start">
          <PreviewCard
            badge={tx({ en: "360° spin viewer", de: "360°-Ansicht" })}
            badgeColor="#6366f1"
            title={tx({ en: "Manage 360° spins across your whole catalog", de: "360°-Ansichten für das ganze Sortiment verwalten" })}
            description={tx({ en: "Browse your product list, filter what you need, and add or manage a 360° spin in one click.", de: "Produktliste durchsuchen, filtern und 360°-Ansichten mit einem Klick hinzufügen oder verwalten." })}
          >
            <SpinViewerIllustration />
          </PreviewCard>

          <PreviewCard
            badge={tx({ en: "AI image generation", de: "KI-Bildgenerierung" })}
            badgeColor="#0d9488"
            title={tx({ en: "Create 360° product views in minutes", de: "360°-Produktansichten in wenigen Minuten" })}
            description={tx({ en: "Upload a single source image and ProductSpin AI generates all 16 frames automatically — ready to publish straight to your product page.", de: "Laden Sie ein einziges Ausgangsbild hoch. ProductSpin AI generiert alle 16 Bilder automatisch, bereit für Ihre Produktseite." })}
          >
            <AIGenerationIllustration />
          </PreviewCard>

          <PreviewCard
            badge={tx({ en: "Analytics", de: "Analytics" })}
            badgeColor="#f59e0b"
            title={tx({ en: "Track performance for every 360° product", de: "Leistung jedes 360°-Produkts verfolgen" })}
            description={tx({ en: "See spin views, interaction rate, and tokens used at a glance — plus which products are converting best.", de: "Aufrufe, Interaktionsrate und verbrauchte Token auf einen Blick. Dazu sehen Sie, welche Produkte am besten verkaufen." })}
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
  const tx = useTx();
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
              alt={tx({ en: "Source product image", de: "Ausgangsbild des Produkts" })}
              fill
              sizes="40px"
              className="object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div style={{ fontSize: 8.5, color: "#111827", fontWeight: 600 }}>
              {tx({ en: "Green Dress", de: "Grünes Kleid" })}
            </div>
            <div style={{ fontSize: 7.5, color: "#9ca3af" }}>
              {tx({ en: "17 images · 1 uploaded · 16 AI generated", de: "17 Bilder · 1 hochgeladen · 16 per KI generiert" })}
            </div>
          </div>
        </div>

        {/* Frame slider preview label */}
        <div className="flex items-center justify-between">
          <span style={{ fontSize: 8, color: "#111827", fontWeight: 700 }}>
            {tx({ en: "Frame slider preview", de: "Vorschau der Bildfolge" })}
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
            {tx({ en: "Clockwise", de: "Im Uhrzeigersinn" })}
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
                alt={tx({ en: `Generated frame ${i}`, de: `Generiertes Bild ${i}` })}
                fill
                sizes="40px"
                className="object-cover"
              />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between">
          <span style={{ fontSize: 7.5, color: "#9ca3af" }}>
            {tx({ en: "16 of 16 frames ready", de: "16 von 16 Bildern fertig" })}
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
            {tx({ en: "View on Product Page", de: "Auf Produktseite ansehen" })}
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
  const tx = useTx();
  const products = [
    { name: { en: "Blue Silk Tuxedo", de: "Smoking aus blauer Seide" }, file: "Blue Silk Tuxedo.webp", added: true },
    { name: { en: "Snowboard", de: "Snowboard" }, file: "Snowboard.webp", added: true },
    {
      name: { en: "EWS Red and Gold Locomotive", de: "EWS-Lokomotive in Rot und Gold" },
      file: "EWS Red and Gold Locomotive.webp",
      added: true,
    },
    {
      name: { en: "Olive Green Jacket", de: "Olivgrüne Jacke" },
      file: "Olive Green Jacket.webp",
      added: false,
    },
    { name: { en: "LED High Tops", de: "LED-High-Tops" }, file: "LED High Tops.webp", added: false },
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
            {tx({ en: "Add 360° spin to your product", de: "360°-Ansicht zum Produkt hinzufügen" })}
          </div>
          <div style={{ fontSize: 6.5, color: "#9ca3af", marginTop: 1 }}>
            {tx({ en: "Use ProductSpin AI to make your products more engaging for customers.", de: "Machen Sie Ihre Produkte mit ProductSpin AI für Kunden interessanter." })}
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
              {tx({ en: "Filter items", de: "Artikel filtern" })}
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
              {tx({ en: "360° spin", de: "360°-Ansicht" })}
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
              key={p.file}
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
                    alt={tx(p.name)}
                    fill
                    sizes="16px"
                    className="object-cover"
                  />
                </div>
                <span
                  className="truncate"
                  style={{ fontSize: 7.5, color: "#111827", fontWeight: 500 }}
                >
                  {tx(p.name)}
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
                  {tx({ en: "Manage 360° Product", de: "360°-Produkt verwalten" })}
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
                  {tx({ en: "Add 360° Product", de: "360°-Produkt hinzufügen" })}
                </span>
              )}
            </div>
          ))}
        </div>

        <span style={{ fontSize: 6.5, color: "#9ca3af", textAlign: "center" }}>
          {tx({ en: "Showing 1–10 of 24 products", de: "1–10 von 24 Produkten" })}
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
  const tx = useTx();
  const stats = [
    { label: { en: "Products with 360°", de: "Produkte mit 360°" }, value: { en: "24", de: "24" } },
    { label: { en: "Spin Views", de: "360°-Aufrufe" }, value: { en: "1,204", de: "1.204" } },
    { label: { en: "Interaction Rate", de: "Interaktionsrate" }, value: { en: "68%", de: "68 %" } },
    { label: { en: "Tokens Used", de: "Verbrauchte Token" }, value: { en: "340", de: "340" } },
  ];

  const topProducts = [
    { rank: 1, name: { en: "Leather Sneaker", de: "Leder-Sneaker" }, views: "312", rate: { en: "92%", de: "92 %" } },
    { rank: 2, name: { en: "Ceramic Mug", de: "Keramikbecher" }, views: "190", rate: { en: "81%", de: "81 %" } },
    { rank: 3, name: { en: "Canvas Tote", de: "Stofftasche" }, views: "144", rate: { en: "77%", de: "77 %" } },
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
            {tx({ en: "Analytics", de: "Analytics" })}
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
            {tx({ en: "This month", de: "Dieser Monat" })}
          </span>
        </div>

        {/* Stat tiles */}
        <div className="grid grid-cols-2 gap-1.5">
          {stats.map((s) => (
            <div
              key={s.label.en}
              className="rounded-xs px-2 py-1.5"
              style={{ background: "#fff", border: "1px solid #e5e7eb" }}
            >
              <div style={{ fontSize: 12, color: "#111827", fontWeight: 700 }}>
                {tx(s.value)}
              </div>
              <div style={{ fontSize: 7, color: "#9ca3af", fontWeight: 500 }}>
                {tx(s.label)}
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
              {tx({ en: "Top Products by Spin Views", de: "Top-Produkte nach 360°-Aufrufen" })}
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
                    {tx(p.name)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span style={{ fontSize: 7.5, color: "#6b7280" }}>
                    {p.views} {tx({ en: "views", de: "Aufrufe" })}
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
                    {tx(p.rate)}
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
