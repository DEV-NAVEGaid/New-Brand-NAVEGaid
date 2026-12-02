// Case studies (/case-studies and /case-studies/<slug>). Copy lives in messages under
// CaseStudiesPage.items.<slug>: headline/body for the list, title/intro/challenge/... for the
// detail page. Service names are keys into CaseStudiesPage.detail.services.

export type CaseStudyService =
  | "webDesign" | "ecommerceDesign" | "shopifyDev" | "webDev" | "webApp" | "cms" | "ongoing";

export interface CaseStudy {
  slug: string;
  client: string;
  image: string;
  url: string;
  /** Platform shown in the fact sheet; left out where it isn't public. */
  platform?: string;
  services: CaseStudyService[];
  /** Testimonial id (lib/data/testimonials) quoted on the detail page. */
  testimonialId: number;
  /** Extra screens for the gallery. A `mobile` screen is shown in a phone-width frame. */
  gallery: { src: string; mobile?: boolean }[];
}

const shot = (file: string) => `/desktop-web-screenshots-resized/${file}.webp`;
const mobileShot = (file: string) => ({ src: `/website-screenshots/${file}.webp`, mobile: true });
const pageShot = (file: string) => ({ src: `/website-screenshots/${file}.webp` });

export const caseStudies: CaseStudy[] = [
  {
    slug: "sol", client: "SOL Eyewear", image: shot("sol-eyewear-desktop-shopify-design"), url: "https://mysolstyle.com/",
    platform: "Shopify", services: ["ecommerceDesign", "shopifyDev"], testimonialId: 5,
    gallery: [{ src: "/website-screenshot-for-testimonial-page/sol-eyewear-ecommerce-case-study.webp" }, mobileShot("sol-eyewear-mobile-store-design")],
  },
  {
    slug: "galeri-labs", client: "Galeri Labs", image: shot("galeri-labs-desktop-website-design-alt"), url: "https://galeri.world/",
    services: ["webDesign", "webDev", "webApp", "ongoing"], testimonialId: 3,
    gallery: [{ src: "/website-screenshot-for-testimonial-page/galeri-labs-ecommerce-case-study.webp" }, pageShot("galeri-labs-ecommerce-website-design")],
  },
  {
    slug: "atelier-of-faith", client: "Atelier of Faith", image: shot("atelier-of-faith-desktop-store-design"), url: "https://www.atelieroffaith.com/",
    services: ["ecommerceDesign", "webDev"], testimonialId: 2,
    gallery: [mobileShot("atelier-of-faith-mobile-store-design")],
  },
  {
    slug: "mister-zeitarbeit", client: "MR Zeitarbeit", image: shot("mister-zeitarbeit-desktop-website-design-alt"), url: "https://misterzeitarbeit.de/",
    services: ["webDesign", "webDev"], testimonialId: 8,
    gallery: [pageShot("mister-zeitarbeit-website-design")],
  },
  {
    slug: "premlist", client: "Premlist", image: shot("premlist-desktop-ecommerce-design"), url: "https://www.premlist.com/",
    platform: "Wix", services: ["webDesign", "cms", "ongoing"], testimonialId: 1,
    gallery: [pageShot("premlist-ecommerce-website-design")],
  },
  {
    slug: "lieferbiene", client: "Lieferbiene", image: shot("lieferbiene-desktop-ecommerce-design"), url: "https://lieferbiene.com/",
    services: ["ecommerceDesign", "webDev"], testimonialId: 6,
    gallery: [mobileShot("lieferbiene-mobile-ecommerce-design")],
  },
];
