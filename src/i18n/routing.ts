import { defineRouting } from 'next-intl/routing';
import { createNavigation } from 'next-intl/navigation';

export const routing = defineRouting({
  // A list of all locales that are supported
  locales: ['en', 'de'],

  // Used when no locale matches
  defaultLocale: 'en',

  // The `pathnames` are used to support localizing pathnames
  // This is optional but recommended for SEO
  localePrefix: 'always',

  // Unprefixed URLs always resolve to /en (never by Accept-Language or cookie),
  // so the middleware can redirect them permanently and Google consolidates on
  // the prefixed address instead of indexing the redirecting one.
  localeDetection: false,

  // Every public page declares hreflang in its metadata (x-default -> /en/...).
  // The middleware's Link header pointed x-default at the unprefixed URL, which
  // 308-redirects; the two conflicting sets made Google pick /contact, /blog/...
  // as canonical ("Duplicate without user-selected canonical" in GSC).
  alternateLinks: false
});

// Lightweight wrappers around Next.js' navigation APIs
// that will consider the routing configuration
export const { Link, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing);
