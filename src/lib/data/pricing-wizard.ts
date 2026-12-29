// ============================================================
// NAVEGaid Pricing Wizard Configuration
// Multi-step progressive pricing flow
// ============================================================

import type { LucideIcon } from "lucide-react";
import {
  ShoppingBag,
  Code,
  Grid3x3,
  Palette,
  Home,
  Package,
  FileText,
  Globe,
  Upload,
  Plug,
  Settings,
  ShoppingCart,
  CreditCard,
  Truck,
} from "lucide-react";

// ============================================================
// TYPES
// ============================================================

export type PlatformId = "shopify" | "wordpress" | "wix" | "custom";

export interface PlatformConfig {
  id: PlatformId;
  name: string;
  icon: LucideIcon;
  description: string;
  gradientColor: string; // Tailwind gradient classes
}

export interface PlatformFeature {
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
}

export interface WixTier {
  id: string;
  name: string;
  price: number;
  isPopular?: boolean;
  features: string[];
}

export interface AddonOption {
  id: string;
  label: string;
  price: number;
}

export interface AdditionalPageOption {
  id: string;
  label: string;
}

export interface ProductImportTier {
  maxProducts: number;
  price: number;
  label: string;
}

export interface CalculatorPlatformConfig {
  basePrice: number;
  additionalPagePrice: number;
  pluginPrice: number;
  productImportTiers: ProductImportTier[];
}

// ============================================================
// PLATFORMS
// ============================================================

export const PLATFORMS: PlatformConfig[] = [
  {
    id: "shopify",
    name: "Shopify",
    icon: ShoppingBag,
    description: "Best for ecommerce brands and product based businesses",
    gradientColor: "from-green-500/20 to-green-600/20",
  },
  {
    id: "wordpress",
    name: "WordPress",
    icon: Code,
    description: "Flexible content and ecommerce with WooCommerce",
    gradientColor: "from-blue-500/20 to-blue-600/20",
  },
  {
    id: "wix",
    name: "Wix",
    icon: Grid3x3,
    description: "Great for small business websites and simple stores",
    gradientColor: "from-purple-500/20 to-purple-600/20",
  },
  {
    id: "custom",
    name: "Custom Code",
    icon: Palette,
    description: "Fully custom websites and applications",
    gradientColor: "from-orange-500/20 to-orange-600/20",
  },
];

// ============================================================
// PLATFORM FEATURES (Step 2 for Shopify/WordPress)
// ============================================================

export const SHOPIFY_FEATURES: PlatformFeature[] = [
  {
    id: "homepage",
    icon: Home,
    title: "Homepage",
    description:
      "Main storefront layout and hero section with optimized conversion flow.",
  },
  {
    id: "collection",
    icon: Package,
    title: "Collection Page",
    description:
      "Product category page with filters, sorting, and grid/list views.",
  },
  {
    id: "product",
    icon: ShoppingBag,
    title: "Product Page",
    description:
      "Product template with image gallery, pricing, variants, and add to cart functionality.",
  },
  {
    id: "policy",
    icon: FileText,
    title: "Policy Pages",
    description:
      "Terms of service, privacy policy, shipping, and returns pages.",
  },
  {
    id: "markets",
    icon: Globe,
    title: "Markets & Shipping",
    description:
      "Shipping zones, rates, and international market configuration.",
  },
  {
    id: "product-upload",
    icon: Upload,
    title: "1 Product Uploaded",
    description:
      "Initial product setup with images, variants, and inventory management.",
  },
  {
    id: "plugin",
    icon: Plug,
    title: "1 Plugin Installed",
    description: "Essential Shopify app installation and configuration.",
  },
];

export const WORDPRESS_FEATURES: PlatformFeature[] = [
  {
    id: "homepage",
    icon: Home,
    title: "Homepage",
    description:
      "Storefront landing page with featured products and promotional sections.",
  },
  {
    id: "shop",
    icon: Grid3x3,
    title: "Shop Page",
    description:
      "Main product listing page with category filters and sorting options.",
  },
  {
    id: "product",
    icon: Package,
    title: "Product Page Template",
    description:
      "Product detail template with image gallery, specifications, and reviews.",
  },
  {
    id: "cart-checkout",
    icon: ShoppingCart,
    title: "Cart & Checkout",
    description:
      "Shopping cart and checkout flow with guest checkout option.",
  },
  {
    id: "policy",
    icon: FileText,
    title: "Policy Pages",
    description:
      "Legal and policy pages including terms, privacy, and shipping policies.",
  },
  {
    id: "payment",
    icon: CreditCard,
    title: "Payment Gateway",
    description:
      "Stripe or PayPal integration for secure payment processing.",
  },
  {
    id: "shipping",
    icon: Truck,
    title: "Shipping Configuration",
    description: "Shipping rules, zones, and rate calculation setup.",
  },
  {
    id: "tax",
    icon: Settings,
    title: "Tax Setup",
    description: "Regional tax configuration for compliance and automation.",
  },
  {
    id: "product-upload",
    icon: Upload,
    title: "1 Product Uploaded",
    description: "Initial product added with complete details and images.",
  },
  {
    id: "plugins",
    icon: Plug,
    title: "2 Essential Plugins",
    description: "Core WooCommerce plugins installed and configured.",
  },
];

// ============================================================
// WIX TIERS (Step 2 for Wix)
// ============================================================

export const WIX_TIERS: WixTier[] = [
  {
    id: "basic",
    name: "Basic",
    price: 190,
    features: ["5 pages", "Basic enhancements", "Delivery 2\u20133 days"],
  },
  {
    id: "standard",
    name: "Standard",
    price: 280,
    isPopular: true,
    features: [
      "6\u201310 pages",
      "UI / UX improvements",
      "CMS integration",
      "Delivery 5\u20137 days",
    ],
  },
  {
    id: "premium",
    name: "Premium",
    price: 470,
    features: [
      "6\u201310 pages",
      "UI / UX improvements",
      "CMS integration",
      "Automation setup",
      "Custom code",
      "Delivery 7\u201310 days",
    ],
  },
];

// ============================================================
// CALCULATOR CONFIG (Step 3 for Shopify/WordPress)
// ============================================================

export const CALCULATOR_CONFIG: Record<
  "shopify" | "wordpress",
  CalculatorPlatformConfig
> = {
  shopify: {
    basePrice: 235,
    additionalPagePrice: 95,
    pluginPrice: 14,
    productImportTiers: [
      { maxProducts: 100, price: 45, label: "1\u2013100 products" },
      { maxProducts: 1000, price: 95, label: "100\u20131K products" },
      { maxProducts: Infinity, price: 190, label: "1K+ products" },
    ],
  },
  wordpress: {
    basePrice: 190,
    additionalPagePrice: 110,
    pluginPrice: 19,
    productImportTiers: [
      { maxProducts: 100, price: 65, label: "1\u2013100 products" },
      { maxProducts: 1000, price: 140, label: "100\u20131K products" },
      { maxProducts: Infinity, price: 280, label: "1K+ products" },
    ],
  },
};

export const ADDITIONAL_PAGE_OPTIONS: AdditionalPageOption[] = [
  { id: "about", label: "About Us" },
  { id: "faq", label: "FAQ" },
  { id: "lookbook", label: "Lookbook" },
  { id: "other", label: "Other" },
];

export const ADDON_OPTIONS: AddonOption[] = [
  { id: "seo", label: "SEO setup", price: 140 },
  { id: "speed", label: "Speed optimization", price: 95 },
  { id: "analytics", label: "Analytics setup", price: 70 },
  { id: "integrations", label: "App integrations", price: 115 },
];

// ============================================================
// HELPERS
// ============================================================

export function getFeaturesForPlatform(
  platformId: PlatformId,
): PlatformFeature[] {
  if (platformId === "shopify") return SHOPIFY_FEATURES;
  if (platformId === "wordpress") return WORDPRESS_FEATURES;
  return [];
}

/** Whole euros; null where the price depends on the package or the project. */
export function getStartingPrice(platformId: PlatformId): number | null {
  if (platformId === "shopify" || platformId === "wordpress") return CALCULATOR_CONFIG[platformId].basePrice;
  return null;
}

export function getAccentColor(platformId: PlatformId): {
  border: string;
  bg: string;
  iconBg: string;
  iconBgLight: string;
  iconColor: string;
  cardBg: string;
  cardBorder: string;
  hoverBorder: string;
  text: string;
} {
  if (platformId === "shopify") {
    return {
      border: "border-green-500",
      bg: "from-green-50 to-green-100/50",
      iconBg: "from-green-500 to-green-600",
      iconBgLight: "from-green-500/20 to-green-600/20",
      iconColor: "text-green-600",
      cardBg: "from-green-50/50",
      cardBorder: "border-green-100",
      hoverBorder: "hover:border-green-200",
      text: "text-green-600",
    };
  }
  return {
    border: "border-blue-500",
    bg: "from-blue-50 to-blue-100/50",
    iconBg: "from-blue-500 to-blue-600",
    iconBgLight: "from-blue-500/20 to-blue-600/20",
    iconColor: "text-blue-600",
    cardBg: "from-blue-50/50",
    cardBorder: "border-blue-100",
    hoverBorder: "hover:border-blue-200",
    text: "text-blue-600",
  };
}
