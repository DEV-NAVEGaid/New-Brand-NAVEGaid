import { defineRouting } from 'next-intl/routing';

// Kept apart from routing.ts so the proxy can import it: createNavigation there loads
// i18n/request.ts (and next/root-params), which Next refuses in the proxy bundle.
export const routing = defineRouting({
  // A list of all locales that are supported
  locales: ['en', 'de'],

  // Used when no locale matches
  defaultLocale: 'en',

  // The `pathnames` are used to support localizing pathnames
  // This is optional but recommended for SEO
  localePrefix: 'always',

  // The proxy sends unprefixed URLs to /de or /en itself, by the remembered choice or the
  // visitor's country (see lib/utils/localePreference.ts). Prefixed URLs are never redirected.
  localeDetection: false,

  // Every public page declares hreflang in its metadata (x-default -> /en/...).
  // The middleware's Link header pointed x-default at the unprefixed URL, which
  // redirects; the two conflicting sets made Google pick /contact, /blog/...
  // as canonical ("Duplicate without user-selected canonical" in GSC).
  alternateLinks: false
});
