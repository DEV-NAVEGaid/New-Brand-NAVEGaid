"use client";

import Script from "next/script";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { googleConsent, NO_CONSENT, readConsent, type Consent } from "@/lib/utils/consent";
import { noteArrival } from "@/lib/utils/leadOrigin";

// Plugin feedback links carry the merchant's shop domain in the query string,
// and GTM and Contentsquare send the full page URL, so that page loads neither.
// ponytail: a client-side navigation INTO the page after GTM has loaded can still
// send a history page_view; merchants arrive from the email on a fresh load.
const NO_ANALYTICS = /^\/(de|en)\/plugin-feedback\/?$/;

// Previews and local builds must not send visits to the live accounts.
const LIVE_HOSTS = ["www.navegaid.com", "navegaid.com"];

const COOKIEYES_SRC = "https://cdn-cookieyes.com/client_data/add2b6b1212033b1ab78080144894f16/script.js";

type TagWindow = Window & { dataLayer?: unknown[]; _uxa?: unknown[] };

/** gtag(): Google's tags only read consent commands that arrive as an `arguments` object. */
function gtag(..._command: unknown[]) {
  const w = window as TagWindow;
  // eslint-disable-next-line prefer-rest-params
  (w.dataLayer ??= []).push(arguments);
}

/** Null until the page runs on the live site; then the visitor's current choice. */
function useConsent(): Consent | null {
  const [consent, setConsent] = useState<Consent | null>(null);

  useEffect(() => {
    if (!LIVE_HOSTS.includes(location.hostname)) return;

    gtag("consent", "default", googleConsent(NO_CONSENT));
    const apply = (next: Consent) => {
      gtag("consent", "update", googleConsent(next));
      setConsent(next);
      // A loaded tag can't be unloaded; Contentsquare's opt-out stops it and deletes its cookies.
      // Only once it's on the page: a queued "optout" would otherwise run when a later accept loads it.
      // ponytail: _cs_optout lasts 13 months, so accept-after-reject in one browser stays opted out.
      if (!next.analytics && document.getElementById("contentsquare")) {
        ((window as TagWindow)._uxa ??= []).push(["optout"]);
      }
    };
    apply(readConsent(document.cookie));

    const onUpdate = (event: Event) => {
      const { accepted } = (event as CustomEvent<{ accepted: string[] }>).detail;
      apply({
        functional: accepted.includes("functional"),
        analytics: accepted.includes("analytics"),
        advertisement: accepted.includes("advertisement"),
      });
    };
    document.addEventListener("cookieyes_consent_update", onUpdate);
    return () => document.removeEventListener("cookieyes_consent_update", onUpdate);
  }, []);

  return consent;
}

/** The cookie banner, and the tags that wait for its answer: nothing is sent before consent. */
export default function Analytics() {
  const pathname = usePathname();
  const consent = useConsent();
  useEffect(noteArrival, []);
  if (!consent) return null;
  const tracked = !NO_ANALYTICS.test(pathname);

  return (
    <>
      <Script id="cookieyes" src={COOKIEYES_SRC} strategy="afterInteractive" />
      {/* Google Tag Manager's official snippet (Analytics, Ads). There is no <noscript> version:
          without scripts nobody can consent. */}
      {tracked && (consent.analytics || consent.advertisement) && (
        <Script id="gtm-init" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-PWF4XPXS');`}
        </Script>
      )}
      {/* Contentsquare (formerly Hotjar) */}
      {tracked && consent.analytics && (
        <Script
          id="contentsquare"
          src="https://t.contentsquare.net/uxa/5fd54f8d6cb73.js"
          strategy="afterInteractive"
        />
      )}
    </>
  );
}
