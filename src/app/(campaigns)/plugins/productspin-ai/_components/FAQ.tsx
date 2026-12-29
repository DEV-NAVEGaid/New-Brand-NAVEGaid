"use client";

import { useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "@/lib/hooks/useInView";
import { useAccordion } from "@/lib/hooks/useAccordion";
import { useTx } from "../_lib/locale";

const faqs = [
  {
    question: { en: "What is ProductSpin AI?", de: "Was ist ProductSpin AI?" },
    answer:
      { en: "ProductSpin AI is a Shopify app that uses artificial intelligence to generate professional product images, lifestyle photos, transparent backgrounds, and interactive 360° product spins from a single product photo.", de: "ProductSpin AI ist eine Shopify-App, die mit künstlicher Intelligenz aus einem einzigen Produktfoto professionelle Produktbilder, Lifestyle-Bilder, transparente Hintergründe und interaktive 360°-Ansichten erstellt." },
  },
  {
    question: { en: "How do AI product spins work?", de: "Wie funktionieren 360°-Ansichten mit KI?" },
    answer:
      { en: "Upload one product image. ProductSpin AI generates multiple angles and combines them into an interactive 360° product viewer that customers can rotate directly on your Shopify store.", de: "Laden Sie ein Produktbild hoch. ProductSpin AI generiert mehrere Blickwinkel und verbindet sie zu einer interaktiven 360°-Ansicht, die Ihre Kunden direkt in Ihrem Shopify-Shop drehen können." },
  },
  {
    question: { en: "Do I need photography skills?", de: "Brauche ich Erfahrung in der Fotografie?" },
    answer:
      { en: "No. Upload a product image and ProductSpin AI creates professional-quality images and 360° spins in minutes.", de: "Nein. Laden Sie ein Produktbild hoch, und ProductSpin AI erstellt in wenigen Minuten Bilder und 360°-Ansichten in professioneller Qualität." },
  },
  {
    question: { en: "Does ProductSpin AI work with all Shopify themes?", de: "Funktioniert ProductSpin AI mit allen Shopify-Themes?" },
    answer:
      { en: "It works with Online Store 2.0 themes. You turn it on as an app embed in your theme, with no coding needed.", de: "Die App funktioniert mit Themes für Online Store 2.0. Sie aktivieren sie als App-Einbettung in Ihrem Theme, ganz ohne Code." },
  },
  {
    question: { en: "Will ProductSpin AI slow down my Shopify store?", de: "Macht ProductSpin AI meinen Shopify-Shop langsamer?" },
    answer:
      { en: "No. Generated images are automatically optimized using modern image formats and delivered through a global CDN to maintain fast loading speeds.", de: "Nein. Die generierten Bilder werden automatisch in modernen Bildformaten optimiert und über ein weltweites CDN ausgeliefert, damit Ihr Shop schnell lädt." },
  },
  {
    question: { en: "Can I replace my existing product images?", de: "Kann ich meine vorhandenen Produktbilder ersetzen?" },
    answer:
      { en: "Yes. You can keep your current images or replace them with AI-generated images, lifestyle images, transparent backgrounds, or interactive 360° product spins.", de: "Ja. Sie können Ihre aktuellen Bilder behalten oder durch KI-Bilder, Lifestyle-Bilder, Bilder mit transparentem Hintergrund oder interaktive 360°-Ansichten ersetzen." },
  },
  {
    question: { en: "How many images can I generate?", de: "Wie viele Bilder kann ich generieren?" },
    answer:
      { en: "The number of images depends on your plan and available AI tokens. Additional token packs can be purchased anytime.", de: "Das hängt von Ihrem Plan und Ihren verfügbaren KI-Token ab. Weitere Token-Pakete können Sie jederzeit kaufen." },
  },
  {
    question: { en: "Can I edit generated images?", de: "Kann ich generierte Bilder bearbeiten?" },
    answer:
      { en: "Yes. You can regenerate, create different styles, backgrounds, and multiple variations whenever needed.", de: "Ja. Sie können Bilder jederzeit neu generieren und andere Stile, Hintergründe und Varianten erstellen." },
  },
  {
    question: { en: "Do I own the generated images?", de: "Gehören mir die generierten Bilder?" },
    answer:
      { en: "Yes. All generated images can be used for your Shopify store and marketing materials.", de: "Ja. Sie können alle generierten Bilder in Ihrem Shopify-Shop und für Ihr Marketing verwenden." },
  },
  {
    question: { en: "Can I use ProductSpin AI for any product category?", de: "Eignet sich ProductSpin AI für jede Produktkategorie?" },
    answer:
      { en: "Yes. ProductSpin AI works for fashion, jewelry, beauty, electronics, home goods, automotive products, pet products, and many other ecommerce categories.", de: "Ja. ProductSpin AI eignet sich für Mode, Schmuck, Beauty, Elektronik, Wohnartikel, Autozubehör, Tierbedarf und viele weitere Kategorien im E-Commerce." },
  },
];

function FAQItem({
  question,
  answer,
  isOpen,
  onToggle,
}: {
  question: string;
  answer: string;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const accordion = useAccordion({
    isOpen,
    onToggle,
    duration: 300,
    easing: "ease-out",
  });

  return (
    <div data-faq-item>
      <button
        {...accordion.buttonProps}
        className="w-full flex items-center justify-between gap-6 py-5 md:py-6 text-left cursor-pointer group"
      >
        <span
          className="font-geist text-base md:text-lg text-bgDark"
          style={{ fontWeight: 600 }}
        >
          {question}
        </span>
        <ChevronDown
          className="shrink-0 w-5 h-5 text-bgDark/50 transition-transform duration-300"
          style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0deg)" }}
        />
      </button>
      <div ref={accordion.contentRef} {...accordion.contentProps}>
        <p
          className="font-geist text-sm md:text-base text-gray-600 leading-relaxed pb-6 pr-10 md:leading-6"
          style={{ fontWeight: 400 }}
        >
          {answer}
        </p>
      </div>
    </div>
  );
}

export default function ProdspinFAQ() {
  const tx = useTx();
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const sectionRef = useRef<HTMLElement>(null);
  const { ref: inViewRef, inView } = useInView({ threshold: 0.15, triggerOnce: true });

  useGSAP(
    () => {
      if (!inView || !sectionRef.current) return;

      gsap.from(offscreen("[data-faq-heading]"), {
        opacity: 0, y: 30, duration: 0.6, ease: "power3.out",
      });

      const items = gsap.utils.toArray<HTMLElement>("[data-faq-item]");
      gsap.from(offscreen(items), {
        opacity: 0, y: 20, duration: 0.5, stagger: 0.06, delay: 0.15, ease: "power3.out",
      });
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  return (
    <section
      id="faq"
      className="py-12 md:py-20 bg-white"
      ref={(el) => { sectionRef.current = el; inViewRef(el); }}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div data-faq-heading className="text-center mb-16">
          <h2
            className="section-title text-titleInk"
          >
            {tx({ en: "Frequently asked questions", de: "Häufig gestellte Fragen" })}
          </h2>
        </div>

        <div className="max-w-3xl mx-auto bg-white rounded-xs shadow-xs border border-gray-100 px-6 md:px-10 divide-y divide-gray-100">
          {faqs.map((faq, index) => (
            <FAQItem
              key={index}
              question={tx(faq.question)}
              answer={tx(faq.answer)}
              isOpen={openIndex === index}
              onToggle={() => setOpenIndex(openIndex === index ? null : index)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
