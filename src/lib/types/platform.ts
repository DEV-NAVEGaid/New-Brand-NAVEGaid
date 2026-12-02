/**
 * Platform type definitions for Calendly routing
 */

export type PlatformId = "shopify" | "wordpress" | "wix" | "webflow" | "custom";

export interface Platform {
  id: PlatformId;
  name: string;
  logo?: string;
  logoWidth?: number;
  logoHeight?: number;
  isIcon?: boolean;
  calendlyUrl: string;
}
