import Image from "next/image";
import { Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils/cn";

interface ClientLogo {
  id: string;
  name: string;
  logo: string;
  about: string;
  url?: string;
  /** Artwork has an opaque white background, so it needs a blend instead of a filter. */
  opaque?: boolean;
}

// Real client work first, then the platforms we build on; the last cells take the soft-sell CTA.
const logos: ClientLogo[] = [
  {
    id: "house-of-geve",
    name: "House of G.EVE",
    logo: "/website-logo/house-of-geve-shopify-client-logo.webp",
    about: "Fashion label — Shopify storefront and custom theme.",
    url: "https://houseofgeve.com/",
  },
  {
    id: "galeri-labs",
    name: "Galeri Labs",
    logo: "/website-logo/galeri-labs-ecommerce-client-logo.webp",
    about: "Tech studio — marketing site and ecommerce build.",
    url: "https://galeri.world/",
  },
  {
    id: "mr-zeitarbeit",
    name: "MR Zeitarbeit",
    logo: "/website-logo/mister-zeitarbeit-client-logo.webp",
    about: "Recruitment agency — multilingual website and applicant flow.",
    url: "https://misterzeitarbeit.de/",
    opaque: true,
  },
  {
    id: "premlist",
    name: "Premlist",
    logo: "/website-logo/premlist-ecommerce-client-logo.webp",
    about: "Real estate platform — property listings and lead capture.",
    url: "https://www.premlist.com/",
  },
  {
    id: "atelier-of-faith",
    name: "Atelier of Faith",
    logo: "/website-logo/atelier-of-faith-ecommerce-client-logo.webp",
    about: "Creative studio — portfolio site and online store.",
    url: "https://www.atelieroffaith.com/",
  },
  {
    id: "morgenfreude",
    name: "MORGENFREUDE",
    logo: "/website-logo/morgenfreude-ecommerce-client-logo.avif",
    about: "Lifestyle brand — Shopify storefront and brand site.",
    url: "https://morgenfreude.com/",
  },
  {
    id: "sol",
    name: "SOL",
    logo: "/website-logo/sol-eyewear-shopify-client-logo.avif",
    about: "Eyewear label — Shopify store and product experience.",
    url: "https://mysolstyle.com/",
    opaque: true,
  },
  {
    id: "hair-deux",
    name: "Hair Deux",
    logo: "/website-logo/hair-deux-ecommerce-client-logo.webp",
    about: "Beauty salon — booking-led website and online shop.",
    url: "https://usehairdeux.com/",
  },
  {
    id: "lieferbiene",
    name: "Lieferbiene",
    logo: "/website-logo/lieferbiene-ecommerce-client-logo.avif",
    about: "Delivery service — ordering website and storefront.",
    url: "https://lieferbiene.com/",
  },
  {
    id: "anime-pass",
    name: "Anime Pass",
    logo: "/prodspin-pictures/anime-pass-ecommerce-client-logo.webp",
    about: "Anime merch store — ecommerce storefront.",
  },
  {
    id: "distylled",
    name: "Distylled",
    logo: "/prodspin-pictures/distylled-ecommerce-client-logo.webp",
    about: "Spirits brand — ecommerce storefront.",
  },
  {
    id: "zyndicat",
    name: "Zyndicat",
    logo: "/prodspin-pictures/zyndicat-ecommerce-client-logo.webp",
    about: "Media brand — website and digital storefront.",
  },
  {
    id: "prodspin",
    name: "ProdSpin",
    logo: "/prodspin-pictures/prodspin-logo.webp",
    about: "Product video tool — marketing site and app landing page.",
    opaque: true,
  },
  {
    id: "shopify",
    name: "Shopify Partner",
    logo: "/logos/shopify-partner-web-development-logo.svg",
    about: "Commerce platform — custom themes and Shopify Plus builds.",
  },
  {
    id: "webflow",
    name: "Webflow",
    logo: "/logos/webflow-web-development-platform-logo.svg",
    about: "No-code platform — marketing sites built in Webflow.",
  },
  {
    id: "wix",
    name: "Wix",
    logo: "/logos/wix-web-development-platform-logo.svg",
    about: "Website platform — Wix builds for small businesses.",
  },
  {
    id: "wordpress",
    name: "WordPress",
    logo: "/logos/wordpress-ecommerce-web-development-logo.svg",
    about: "CMS platform — WordPress and WooCommerce builds.",
  },
];

function LogoCell({ client }: { client: ClientLogo }) {
  const logo = (
    <span className="relative block h-7 w-20 opacity-50 transition-opacity duration-300 group-hover:opacity-0 group-focus-within:opacity-0 sm:h-10 sm:w-40">
      <Image
        src={client.logo}
        alt={client.name}
        fill
        sizes="160px"
        unoptimized
        className={cn(
          "object-contain",
          client.opaque ? "mix-blend-multiply grayscale" : "brightness-0",
        )}
      />
    </span>
  );

  return (
    <div className="group relative flex min-h-[96px] items-center justify-center bg-white px-3 py-6 sm:min-h-[132px] sm:px-6 sm:py-8">
      {client.url ? (
        <a
          href={client.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Visit ${client.name} website`}
          className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-bgDark/60"
        >
          {logo}
        </a>
      ) : (
        logo
      )}

      {/* The plus only opens the preview; it is not a separate action. */}
      <span
        aria-hidden="true"
        className="absolute right-2 top-2 text-sm sm:right-3 sm:top-3 sm:text-base leading-none text-bgDark/30 transition-colors duration-300 group-hover:text-accentBlue group-focus-within:text-accentBlue"
      >
        +
      </span>

      <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center px-2 text-center opacity-0 sm:px-4 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
        <p className="font-outfit text-sm text-bgDark sm:text-base">{client.name}</p>
        <p className="mt-1 max-w-[16rem] font-geist text-xs leading-4 text-bgDark/60 sm:text-sm">{client.about}</p>
      </div>
    </div>
  );
}

export default function TrustedBy() {
  const t = useTranslations("TrustedBy");

  return (
    <section className="bg-white py-14 md:py-16 lg:py-20">
      <div className="px-page-9">
        <div className="mb-10 text-center md:mb-12">
          <p className="section-eyebrow font-geist-mono font-medium uppercase text-eyebrow">{t("eyebrow")}</p>
          <h2 className="section-title mt-3 text-titleInk">{t("title")}</h2>
        </div>

        {/* 5 x 4: 17 logos, the soft-sell cell, and two closing empties (dropped below lg, where
            the 18 cells already fill 3-column rows) */}
        <div className="grid grid-cols-3 gap-px bg-bgDark/10 lg:grid-cols-5">
          {logos.map((client) => (
            <LogoCell key={client.id} client={client} />
          ))}

          <div className="flex min-h-[96px] items-center justify-center bg-white px-2 sm:min-h-[132px] sm:px-4">
            <Link
              href="/contact?source=trusted-by&type=cta"
              className="dither-hover inline-flex items-center gap-2 whitespace-nowrap px-1 py-1 font-geist text-xs font-semibold text-bgDark sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-bgDark"
            >
              {t("yourCompany")}
              <Sparkles className="hidden size-4 shrink-0 sm:block" aria-hidden="true" />
            </Link>
          </div>

          <div className="hidden min-h-[132px] bg-white lg:block" />
          <div className="hidden min-h-[132px] bg-white lg:block" />
        </div>
      </div>
    </section>
  );
}
