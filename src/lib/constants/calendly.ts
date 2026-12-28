// Calendly configuration and utility functions

/**
 * Calendly Team Members
 */
export const CALENDLY_URLS = {
  HENRY: "https://calendar.app.google/sHxVBPPJLUC4Nk9h8",
} as const;

/**
 * Get Calendly URL based on locale and platform
 *
 *
 * @param locale - 'en' or 'de'
 * @param platform - Platform identifier (optional for email templates)
 * @returns Calendly URL
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function getCalendlyUrl(locale: string, platform?: string): string {
  return CALENDLY_URLS.HENRY;
}

/**
 * Track Calendly click analytics
 *
 * @param platform - Platform selected
 * @param locale - Current locale
 * @param source - Click source for tracking
 */
export function trackCalendlyClick(
  platform: string,
  locale: string,
  source: string,
): void {
  // GA4 loads through GTM only, so there is no window.gtag: events go to the dataLayer for a GTM tag to pick up.
  window.dataLayer = window.dataLayer ?? [];
  window.dataLayer.push({
    event: "calendly_routing",
    event_category: "booking",
    event_label: platform,
    locale: locale,
    calendly_rep: "henry",
    source: source,
  });
}

// Source identifiers for tracking
export const CALENDLY_SOURCES = {
  // Platform selection
  PLATFORM_CARD: "platform-card",
} as const;
