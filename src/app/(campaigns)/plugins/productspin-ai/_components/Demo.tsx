"use client";

import { useEffect, useRef, useState } from "react";
import {
  Shirt,
  Sofa,
  Gamepad2,
  Gem,
  RotateCw,
  ImageIcon,
  Loader2,
  ShoppingCart,
  ChevronDown,
} from "lucide-react";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "@/lib/hooks/useInView";
import { cn } from "@/lib/utils/cn";
import { useAccordion } from "@/lib/hooks/useAccordion";
import { useIsDesktop } from "@/lib/hooks/useIsDesktop";
import { useTx, type Copy } from "../_lib/locale";

interface DemoProduct {
  /** Label shown above the viewer itself (describes the interaction mode, not the product). */
  name: Copy;
  /** Storefront-style product name shown in the info panel, e.g. what a shopper would see on a PDP. */
  productName: Copy;
  price: Copy;
  description: Copy;
  details: Copy;
  materials: Copy;
  /** Ordered list of 360° spin frame image URLs. Empty until real product photography is added. */
  frames: string[];
}

/** Identical across every demo category — shown as the last accordion row in the info panel. */
const SHIPPING_RETURNS =
  { en: "Free shipping on orders over $50. Easy 30-day returns. If it's not right, send it back for a full refund.", de: "Kostenloser Versand ab 50 $. 30 Tage Rückgabe. Passt etwas nicht, schicken Sie es zurück und erhalten den vollen Preis erstattet." };

interface DemoCategory {
  icon: typeof Shirt;
  title: Copy;
  description: Copy;
  accent: string;
  gradient: string;
  products: DemoProduct[];
}

/** Builds a numerically-ordered (0..count-1) frame list from a `/prodspin-pictures/<folder>` set. */
function buildFrames(folder: string, prefix: string, count: number) {
  // encodeURIComponent, not encodeURI: folder names contain "&", which the
  // Next static server 404s unless it is escaped.
  return Array.from({ length: count }, (_, i) =>
    `/prodspin-pictures/${encodeURIComponent(folder)}/${prefix}-${i}.webp`,
  );
}

const demoCategories: DemoCategory[] = [
  {
    icon: Shirt,
    title: { en: "Fashion & apparel", de: "Mode & Bekleidung" },
    description:
      { en: "Let shoppers spin garments 360° to see fit and detail from every angle.", de: "Ihre Kunden drehen Kleidungsstücke um 360° und sehen Passform und Details aus jedem Winkel." },
    accent: "#10b981",
    gradient: "linear-gradient(135deg, #10b981, #14b8a6)",
    products: [
      {
        name: { en: "Manual Spin Demo Product", de: "Demo: Produkt selbst drehen" },
        productName: { en: "Everyday Court Sneakers", de: "Court-Sneaker für jeden Tag" },
        price: { en: "$79.00", de: "79,00 $" },
        description:
          { en: "A low-profile court sneaker with a cushioned sole and breathable upper, built for all-day wear.", de: "Flacher Court-Sneaker mit gedämpfter Sohle und atmungsaktivem Obermaterial, gemacht für den ganzen Tag." },
        details:
          { en: "Low-profile court sneaker featuring a cushioned midsole and a breathable knit upper. Durable rubber outsole grips on any surface.", de: "Flacher Court-Sneaker mit gedämpfter Zwischensohle und atmungsaktivem Strick-Obermaterial. Die robuste Gummisohle hält auf jedem Untergrund." },
        materials: { en: "Knit textile upper, EVA foam midsole, rubber outsole.", de: "Obermaterial aus Strick, Zwischensohle aus EVA-Schaum, Laufsohle aus Gummi." },
        frames: buildFrames("Fashion and Apparel", "FA", 17),
      },
    ],
  },
  {
    icon: Sofa,
    title: { en: "Furniture & home goods", de: "Möbel & Wohnen" },
    description:
      { en: "Show scale and craftsmanship with interactive spins instead of static photos.", de: "Zeigen Sie Größe und Verarbeitung mit interaktiven Ansichten statt mit statischen Fotos." },
    accent: "#3b82f6",
    gradient: "linear-gradient(135deg, #3b82f6, #06b6d4)",
    products: [
      {
        name: { en: "Manual Spin Demo Product", de: "Demo: Produkt selbst drehen" },
        productName: { en: "Modular Storage Shelf", de: "Modulares Aufbewahrungsregal" },
        price: { en: "$189.00", de: "189,00 $" },
        description:
          { en: "An open-frame storage shelf with a removable fabric bin keeps everyday clutter organized and in reach.", de: "Offenes Regal mit herausnehmbarer Stoffbox, das Alltagsdinge ordentlich und griffbereit hält." },
        details:
          { en: "Open-frame shelving unit with a slot-in fabric storage bin. Stackable and modular, so it scales from a single cube to a full shelving wall.", de: "Offenes Regal mit einschiebbarer Stoffbox. Stapelbar und modular, vom einzelnen Würfel bis zur ganzen Regalwand." },
        materials: { en: "Powder-coated steel frame, woven fabric storage bin.", de: "Pulverbeschichteter Stahlrahmen, Box aus Webstoff." },
        frames: buildFrames("Furniture & Home Goods", "FG", 17),
      },
    ],
  },
  {
    icon: Gamepad2,
    title: { en: "Toys & gadgets", de: "Spielzeug & Gadgets" },
    description:
      { en: "Showcase moving parts, textures, and playful details from every angle.", de: "Zeigen Sie bewegliche Teile, Oberflächen und verspielte Details aus jedem Winkel." },
    accent: "#6366f1",
    gradient: "linear-gradient(135deg, #6366f1, #8b5cf6)",
    products: [
      {
        name: { en: "Manual Spin Demo Product", de: "Demo: Produkt selbst drehen" },
        productName: { en: "Collectible Vinyl Figure", de: "Vinyl-Sammelfigur" },
        price: { en: "$24.99", de: "24,99 $" },
        description:
          { en: "A hand-painted collectible with fine detail work and a weighted display base, shelf-ready for collectors and gift-givers alike.", de: "Handbemalte Sammelfigur mit feinen Details und beschwertem Sockel, für Sammler und zum Verschenken." },
        details:
          { en: "Hand-painted collectible figure featuring fine detail work and a weighted display base that keeps it steady on any shelf.", de: "Handbemalte Sammelfigur mit feinen Details und einem beschwerten Sockel, der ihr auf jedem Regal Halt gibt." },
        materials: { en: "PVC vinyl, non-toxic paint, weighted resin base.", de: "PVC-Vinyl, ungiftige Farbe, beschwerter Sockel aus Kunstharz." },
        frames: buildFrames("Toys & Gadget", "TG", 17),
      },
    ],
  },
  {
    icon: Gem,
    title: { en: "Jewelry & accessories", de: "Schmuck & Accessoires" },
    description:
      { en: "Generate polished AI product shots without a professional photo studio.", de: "Erstellen Sie hochwertige KI-Produktbilder ohne professionelles Fotostudio." },
    accent: "#f97316",
    gradient: "linear-gradient(135deg, #f97316, #ef4444)",
    products: [
      {
        name: { en: "Manual Spin Demo Product", de: "Demo: Produkt selbst drehen" },
        productName: { en: "Green Opal Pendant Necklace", de: "Halskette mit grünem Opal-Anhänger" },
        price: { en: "$79.00", de: "79,00 $" },
        description:
          { en: "A gold-plated pendant necklace set with a genuine green opal, a polished statement piece with a delicate chain.", de: "Vergoldete Halskette mit echtem grünem Opal: ein edler Blickfang an einer feinen Kette." },
        details:
          { en: "Gold-plated pendant necklace featuring a genuine green opal stone in a halo setting, on a fine cable chain with a lobster clasp.", de: "Vergoldete Halskette mit einem echten grünen Opal in Halo-Fassung, an einer feinen Ankerkette mit Karabinerverschluss." },
        materials: { en: "Gold-plated brass setting and chain, genuine opal stone.", de: "Fassung und Kette aus vergoldetem Messing, echter Opal." },
        frames: buildFrames("Jewelry & Accesories", "JA", 17),
      },
    ],
  },
];

export default function ProdspinDemo() {
  const tx = useTx();
  const sectionRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const prevActiveIndexRef = useRef(0);
  const { ref: inViewRef, inView } = useInView({
    threshold: 0.15,
    triggerOnce: true,
  });
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const isDesktop = useIsDesktop();
  const preloadedFramesRef = useRef<Set<string>>(new Set());

  const activeCategory = demoCategories[activeIndex];
  const activeProduct = activeCategory.products[0];

  // Preloads real frame bytes into the browser cache so the 360° viewer's
  // per-mousemove `img.src` swaps never trigger a live network fetch — that
  // network stall (invisible on localhost, very visible in production) is
  // what caused the lag this replaces a fixed setTimeout for.
  useEffect(() => {
    if (!inView) return;
    const frames = activeProduct.frames;
    if (frames.length === 0) {
      setIsLoading(false);
      return;
    }
    if (frames.every((src) => preloadedFramesRef.current.has(src))) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    Promise.all(
      frames.map(
        (src) =>
          new Promise<void>((resolve) => {
            const img = new window.Image();
            img.onload = img.onerror = () => {
              preloadedFramesRef.current.add(src);
              resolve();
            };
            img.src = src;
          }),
      ),
    ).then(() => {
      if (!cancelled) setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [inView, activeProduct.frames]);

  // Once the section is visible, warm the remaining categories' frames in
  // background idle time so switching tabs later also hits cache instantly.
  useEffect(() => {
    if (!inView) return;
    const idle: (cb: () => void) => void =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback
        : (cb) => setTimeout(cb, 200);

    idle(() => {
      demoCategories.forEach((category) => {
        category.products[0].frames.forEach((src) => {
          if (preloadedFramesRef.current.has(src)) return;
          const img = new window.Image();
          img.onload = img.onerror = () => preloadedFramesRef.current.add(src);
          img.src = src;
        });
      });
    });
  }, [inView]);

  useEffect(() => {
    // Tabs sit above the panel until `lg`, so a tap on mobile/tablet can land
    // above the fold — jump the panel into view. Desktop shows both at once
    // already, so skip it there to avoid an unnecessary scroll. Compared
    // against the previous activeIndex (not a mount flag) so this can't
    // mis-fire when `isDesktop` itself resolves from null after mount.
    const categoryChanged = prevActiveIndexRef.current !== activeIndex;
    prevActiveIndexRef.current = activeIndex;
    if (!categoryChanged || isDesktop !== false) return;
    panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [activeIndex, isDesktop]);

  useGSAP(
    () => {
      if (!inView || !sectionRef.current) return;

      gsap.from(offscreen("[data-demo-heading]"), {
        opacity: 0,
        y: 30,
        duration: 0.6,
        ease: "power3.out",
      });

      gsap.from(offscreen("[data-demo-tabs]"), {
        opacity: 0,
        y: 30,
        duration: 0.6,
        ease: "power3.out",
        delay: 0.15,
      });

      gsap.from(offscreen("[data-demo-panel]"), {
        opacity: 0,
        y: 30,
        duration: 0.6,
        ease: "power3.out",
        delay: 0.25,
      });
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  return (
    <section
      id="demo"
      className="py-12 md:py-20 bg-gray-50"
      ref={(el) => {
        sectionRef.current = el;
        inViewRef(el);
      }}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div data-demo-heading className="text-center mb-12 md:mb-16">
          <h2
            className="section-title mb-4 text-titleInk"
          >
            {tx({ en: "See ProductSpin AI in action", de: "ProductSpin AI in Aktion" })}
          </h2>
          <p
            className="section-desc text-gray-600 max-w-2xl mx-auto font-geist"
            style={{ fontWeight: 400 }}
          >
            {tx({ en: "Pick a category below, then move your cursor over the product or swipe on mobile to spin it 360° and explore the interactive viewer your shoppers will see.", de: "Wählen Sie eine Kategorie und bewegen Sie den Mauszeiger über das Produkt oder wischen Sie auf dem Smartphone. So drehen Sie es um 360° und sehen die Ansicht, die auch Ihre Kunden sehen." })}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 lg:gap-10 items-start">
          <div
            data-demo-tabs
            role="tablist"
            aria-label={tx({ en: "Product categories", de: "Produktkategorien" })}
            aria-orientation="vertical"
            className="flex flex-col gap-3"
          >
            {demoCategories.map((category, index) => {
              const isActive = index === activeIndex;
              return (
                <div
                  key={category.title.en}
                  role="tab"
                  aria-selected={isActive}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => setActiveIndex(index)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setActiveIndex(index);
                    } else if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setActiveIndex((index + 1) % demoCategories.length);
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setActiveIndex(
                        (index - 1 + demoCategories.length) %
                          demoCategories.length,
                      );
                    }
                  }}
                  className="rounded-xs p-5 border cursor-pointer transition-colors duration-300"
                  style={{
                    borderColor: isActive ? category.accent : "#e5e7eb",
                    backgroundColor: isActive
                      ? `${category.accent}14`
                      : "#ffffff",
                  }}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="inline-flex items-center justify-center w-10 h-10 rounded-xs shrink-0"
                      style={{ background: category.gradient }}
                    >
                      <category.icon
                        className="w-5 h-5"
                        color="white"
                        strokeWidth={1.5}
                      />
                    </div>
                    <div className="min-w-0">
                      <span
                        className="block text-base text-bgDark font-geist"
                        style={{ fontWeight: 600 }}
                      >
                        {tx(category.title)}
                      </span>
                      {isActive && (
                        <p
                          className="text-gray-600 text-sm mt-1 font-geist"
                          style={{ fontWeight: 400 }}
                        >
                          {tx(category.description)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div
            data-demo-panel
            ref={panelRef}
            role="tabpanel"
            aria-label={tx(activeCategory.title)}
            className="bg-white rounded-xs border border-gray-200 p-6 md:p-8 scroll-mt-24"
          >
            <div className="flex flex-col xl:flex-row xl:items-start gap-8 xl:gap-10">
              <div className="min-w-0 xl:flex-1">
                <div className="flex items-center justify-between mb-5">
                  <h3
                    className="text-bgDark font-geist"
                    style={{ fontWeight: 600, fontSize: 16 }}
                  >
                    {tx(activeProduct.name)}
                  </h3>
                  <div className="flex items-center gap-1.5 text-teal-600">
                    <RotateCw size={14} />
                    <span
                      className="text-xs font-geist"
                      style={{ fontWeight: 600 }}
                    >
                      {tx({ en: "Hover or drag to rotate", de: "Zum Drehen ziehen" })}
                    </span>
                  </div>
                </div>

                <div className="mx-auto aspect-square w-full sm:w-[340px] md:w-[400px] lg:w-[460px] max-w-full rounded-xs overflow-hidden bg-gray-50 border border-gray-200">
                  {isLoading ? (
                    <LoadingIndicator />
                  ) : (
                    <div
                      key={activeIndex}
                      className="w-full h-full animate-in fade-in duration-500 fill-mode-both"
                    >
                      {activeProduct.frames.length > 0 ? (
                        <Spin360Viewer
                          frames={activeProduct.frames}
                          alt={`${tx(activeProduct.name)} — ${tx(activeCategory.title)}`}
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-gray-400">
                          <ImageIcon className="w-8 h-8" strokeWidth={1.5} />
                          <span
                            className="text-xs font-geist"
                            style={{ fontWeight: 500 }}
                          >
                            {tx({ en: "Spin demo images coming soon", de: "Demobilder folgen in Kürze" })}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <p
                  className="mt-3 text-xs text-gray-500 font-geist text-center xl:text-left"
                  style={{ fontWeight: 400 }}
                >
                  {tx({ en: "This is an interactive demo. Hover over the product on desktop or tap and drag on mobile to see it spin 360°.", de: "Dies ist eine interaktive Demo. Fahren Sie am Desktop mit der Maus über das Produkt oder tippen und ziehen Sie auf dem Smartphone, um es um 360° zu drehen." })}
                </p>
              </div>

              <ProductInfoPanel key={activeIndex} product={activeProduct} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ProductInfoPanel({ product }: { product: DemoProduct }) {
  const tx = useTx();
  const sections = [
    { title: { en: "Product Details", de: "Produktdetails" }, content: product.details },
    { title: { en: "Materials", de: "Material" }, content: product.materials },
    { title: { en: "Shipping & Returns", de: "Versand & Rückgabe" }, content: SHIPPING_RETURNS },
  ];

  return (
    <div className="hidden xl:block xl:w-[300px] xl:shrink-0 xl:border-l xl:border-gray-100 xl:pl-8">
      <h4
        className="text-bgDark font-geist"
        style={{ fontWeight: 700, fontSize: 18 }}
      >
        {tx(product.productName)}
      </h4>
      <p
        className="mt-1 text-gray-400 font-geist"
        style={{ fontWeight: 700, fontSize: 18 }}
      >
        {tx(product.price)}
      </p>
      <p
        className="mt-3 text-sm text-gray-600 font-geist leading-relaxed"
        style={{ fontWeight: 400 }}
      >
        {tx(product.description)}
      </p>

      <button
        type="button"
        disabled
        className="mt-5 w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xs bg-gray-200 text-gray-400 font-geist cursor-not-allowed"
        style={{ fontWeight: 600 }}
      >
        <ShoppingCart size={16} />
        {tx({ en: "Add to Cart", de: "In den Warenkorb" })}
      </button>

      <div className="mt-6 divide-y divide-gray-100 border-t border-gray-100">
        {sections.map((section) => (
          <AccordionRow
            key={section.title.en}
            title={tx(section.title)}
            content={tx(section.content)}
          />
        ))}
      </div>
    </div>
  );
}

/** Static display only — not user-toggleable, so this demo panel never invites clicks that go nowhere. Always collapsed. */
function AccordionRow({ title, content }: { title: string; content: string }) {
  const isOpen = false;
  const accordion = useAccordion({ isOpen, duration: 300, easing: "ease-out" });

  return (
    <div>
      <div className="w-full flex items-center justify-between gap-4 py-3.5 text-left cursor-default">
        <span
          className="text-sm text-bgDark font-geist"
          style={{ fontWeight: 600 }}
        >
          {title}
        </span>
        <ChevronDown
          className="shrink-0 w-4 h-4 text-bgDark/50"
          style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0deg)" }}
        />
      </div>
      <div ref={accordion.contentRef} {...accordion.contentProps}>
        <p
          className="text-sm text-gray-600 font-geist leading-relaxed pb-4"
          style={{ fontWeight: 400 }}
        >
          {content}
        </p>
      </div>
    </div>
  );
}

function LoadingIndicator() {
  const tx = useTx();
  return (
    <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-gray-400">
      <Loader2 className="w-8 h-8 animate-spin text-teal-500" />
      <span className="text-xs font-geist" style={{ fontWeight: 500 }}>
        {tx({ en: "Loading 360° demo...", de: "360°-Demo wird geladen …" })}
      </span>
    </div>
  );
}

function Spin360Viewer({ frames, alt }: { frames: string[]; alt: string }) {
  const viewerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const viewer = viewerRef.current;
    const image = imageRef.current;
    if (!viewer || !image || frames.length === 0) return;

    let currentFrame = 0;

    function updateFrame(clientX: number) {
      const rect = viewer!.getBoundingClientRect();
      const x = clientX - rect.left;
      const percentage = x / rect.width;
      const frame = Math.max(
        0,
        Math.min(frames.length - 1, Math.floor(percentage * frames.length)),
      );

      if (frame !== currentFrame) {
        currentFrame = frame;
        image!.src = frames[currentFrame];
      }
    }

    function resetFrame() {
      currentFrame = 0;
      image!.src = frames[0];
    }

    const handleMouseMove = (e: MouseEvent) => updateFrame(e.clientX);
    const handleTouchMove = (e: TouchEvent) =>
      updateFrame(e.touches[0].clientX);

    viewer.addEventListener("mousemove", handleMouseMove);
    viewer.addEventListener("touchmove", handleTouchMove);
    viewer.addEventListener("mouseleave", resetFrame);
    viewer.addEventListener("touchend", resetFrame);

    return () => {
      viewer.removeEventListener("mousemove", handleMouseMove);
      viewer.removeEventListener("touchmove", handleTouchMove);
      viewer.removeEventListener("mouseleave", resetFrame);
      viewer.removeEventListener("touchend", resetFrame);
    };
  }, [frames]);

  return (
    <div
      ref={viewerRef}
      className={cn(
        "relative w-full h-full cursor-ew-resize select-none",
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- the viewer swaps src per frame through the ref */}
      <img
        ref={imageRef}
        src={frames[0]}
        alt={alt}
        draggable={false}
        className="w-full h-full object-contain pointer-events-none"
      />
    </div>
  );
}
