import { ProjectItem } from "@/app/_components/PortfolioShowcase";

export interface WorkItem {
  id: string;
  image?: string;
  /** Optional screen recording; the image is the poster and the fallback. */
  video?: string;
  title?: string;
  category?: string;
  url?: string;
}

// Portfolio Showcase Projects - Using real website screenshots
export const portfolioProjects: ProjectItem[] = [
  {
    id: "1",
    image:
      "/website-screenshots/premlist-ecommerce-website-design.webp",
    title: "Premlist",
    category: "Film premieres and fan events",
    url: "https://www.premlist.com/",
  },
  {
    id: "2",
    image: "/website-screenshots/aboutalexa-website-design.webp",
    title: "Aboutalexa",
    category: "Ecommerce platform",
    url: "https://aboutalexa.de",
  },
  {
    id: "3",
    image:
      "/website-screenshots/mister-zeitarbeit-website-design.webp",
    title: "MR Zeitarbeit",
    category: "Recruitment Agency",
    url: "https://misterzeitarbeit.de/",
  },
  {
    id: "4",
    image:
      "/website-screenshots/galeri-labs-ecommerce-website-design.webp",
    title: "Galeri Labs",
    category: "Well-being technology",
    url: "https://galeri.world/",
  },
  {
    id: "6",
    image:
      "/website-screenshots/house-of-geve-shopify-store-design.webp",
    title: "House of G.EVE",
    category: "Fashion Brand",
    url: "https://houseofgeve.com/",
  },
  {
    id: "7",
    image: "/website-screenshots/atelier-of-faith-mobile-store-design.webp",
    title: "Atelier of Faith",
    category: "Fashion shop",
    url: "https://www.atelieroffaith.com/",
  },
  {
    id: "8",
    image: "/website-screenshots/morgenfreude-mobile-ecommerce-design.webp",
    title: "MORGENFREUDE",
    category: "Beauty brand",
    url: "https://morgenfreude.com/",
  },
  {
    id: "9",
    image: "/website-screenshots/sol-eyewear-mobile-store-design.webp",
    title: "SOL",
    category: "Eyewear brand",
    url: "https://mysolstyle.com/",
  },
  {
    id: "10",
    image: "/website-screenshots/hair-deux-mobile-ecommerce-design.webp",
    title: "Hair Deux",
    category: "Hair ties shop",
    url: "https://usehairdeux.com/",
  },
  {
    id: "11",
    image: "/website-screenshots/lieferbiene-mobile-ecommerce-design.webp",
    title: "Lieferbiene",
    category: "Regional food shop",
    url: "https://lieferbiene.com/",
  },
];

// Work Gallery Projects - Using desktop screenshots
export const workGalleryProjects: WorkItem[] = [
  {
    id: "1",
    image: "/desktop-web-screenshots-resized/aboutalexa-desktop-website-design.webp",
    title: "Aboutalexa",
    category: "Ecommerce platform",
    url: "https://aboutalexa.de",
  },
  {
    id: "2",
    image:
      "/desktop-web-screenshots-resized/house-of-geve-desktop-shopify-design.webp",
    title: "House of G.EVE",
    category: "Fashion Brand",
    url: "https://houseofgeve.com/",
  },
  {
    id: "4",
    image:
      "/desktop-web-screenshots-resized/galeri-labs-desktop-website-design-alt.webp",
    title: "Galeri Labs",
    category: "Well-being technology",
    url: "https://galeri.world/",
  },
  {
    id: "5",
    image:
      "/desktop-web-screenshots-resized/mister-zeitarbeit-desktop-website-design-alt.webp",
    title: "MR Zeitarbeit",
    category: "Recruitment Agency",
    url: "https://misterzeitarbeit.de/",
  },
  {
    id: "6",
    image:
      "/desktop-web-screenshots-resized/premlist-desktop-ecommerce-design.webp",
    title: "Premlist",
    category: "Film premieres and fan events",
    url: "https://www.premlist.com/",
  },
  {
    id: "7",
    image: "/desktop-web-screenshots-resized/atelier-of-faith-desktop-store-design.webp",
    title: "Atelier of Faith",
    category: "Fashion shop",
    url: "https://www.atelieroffaith.com/",
  },
  {
    id: "8",
    image: "/desktop-web-screenshots-resized/morgenfreude-desktop-ecommerce-design.webp",
    title: "MORGENFREUDE",
    category: "Beauty brand",
    url: "https://morgenfreude.com/",
  },
  {
    id: "9",
    image: "/desktop-web-screenshots-resized/sol-eyewear-desktop-shopify-design.webp",
    title: "SOL",
    category: "Eyewear brand",
    url: "https://mysolstyle.com/",
  },
  {
    id: "10",
    image: "/desktop-web-screenshots-resized/hair-deux-desktop-ecommerce-design.webp",
    title: "Hair Deux",
    category: "Hair ties shop",
    url: "https://usehairdeux.com/",
  },
  {
    id: "11",
    image: "/desktop-web-screenshots-resized/lieferbiene-desktop-ecommerce-design.webp",
    title: "Lieferbiene",
    category: "Regional food shop",
    url: "https://lieferbiene.com/",
  },
];
