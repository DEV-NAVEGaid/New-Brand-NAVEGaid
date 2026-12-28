/**
 * Platform type definitions for Calendly routing
 */

import type { LucideIcon } from "lucide-react";

export type PlatformId = "ai-ops" | "shopify" | "wordpress" | "wix" | "webflow" | "custom";

export interface Platform {
  id: PlatformId;
  name: string;
  logo?: string;
  logoWidth?: number;
  logoHeight?: number;
  /** Drawn instead of a logo. */
  icon?: LucideIcon;
  calendlyUrl: string;
}
