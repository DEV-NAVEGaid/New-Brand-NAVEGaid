/** The visitor's choice in the CookieYes banner, as CookieYes saves it in its cookie. */
export interface Consent {
  functional: boolean;
  analytics: boolean;
  advertisement: boolean;
}

export const NO_CONSENT: Consent = { functional: false, analytics: false, advertisement: false };

/** Reads "cookieyes-consent=…,analytics:yes,…" out of document.cookie. */
export function readConsent(cookies: string): Consent {
  const cookie = /(?:^|;\s*)cookieyes-consent=([^;]*)/.exec(cookies)?.[1];
  if (!cookie) return NO_CONSENT;
  const choices = decodeURIComponent(cookie).split(",");
  const accepted = (category: string) => choices.includes(`${category}:yes`);
  return {
    functional: accepted("functional"),
    analytics: accepted("analytics"),
    advertisement: accepted("advertisement"),
  };
}

/** The same choice in the words of Google Consent Mode. */
export function googleConsent({ functional, analytics, advertisement }: Consent) {
  const state = (granted: boolean) => (granted ? "granted" : "denied");
  return {
    ad_storage: state(advertisement),
    ad_user_data: state(advertisement),
    ad_personalization: state(advertisement),
    analytics_storage: state(analytics),
    functionality_storage: state(functional),
    personalization_storage: state(functional),
    security_storage: "granted",
  };
}
