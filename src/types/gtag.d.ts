/**
 * Google Analytics gtag type definitions
 */

interface Window {
  // No gtag: GA4 and Google Ads load through GTM only, so tracking goes through dataLayer.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  dataLayer?: any[];
}
