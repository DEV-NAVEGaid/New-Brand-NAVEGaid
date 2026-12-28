"use client";

import Script from "next/script";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { onFirstInteraction } from "@/lib/utils/firstInteraction";
import { noteArrival } from "@/lib/utils/leadOrigin";

// Plugin feedback links carry the merchant's shop domain in the query string,
// and GTM and Contentsquare send the full page URL, so that page loads neither.
// ponytail: a client-side navigation INTO the page after GTM has loaded can still
// send a history page_view; merchants arrive from the email on a fresh load.
const NO_ANALYTICS = /^\/(de|en)\/plugin-feedback\/?$/;

// CookieYes runs inside GTM and keeps the visitor's choice in the "cookieyes-consent"
// cookie ("…,analytics:yes,…"). GTM's own tags follow it through Consent Mode;
// Contentsquare is loaded here, so it waits for the Analytics category itself.
const ANALYTICS_CONSENT = /(?:^|;\s*)cookieyes-consent=[^;]*analytics(?::|%3A)yes/;

type ConsentUpdate = CustomEvent<{ accepted: string[]; rejected: string[] }>;

function useAnalyticsConsent(): boolean {
  const [granted, setGranted] = useState(false);

  useEffect(() => {
    setGranted(ANALYTICS_CONSENT.test(document.cookie));

    const onUpdate = (event: Event) => {
      const accepted = (event as ConsentUpdate).detail.accepted.includes("analytics");
      setGranted(accepted);
      // A loaded tag can't be unloaded; Contentsquare's opt-out stops it and deletes its cookies.
      // Only once it's on the page: a queued "optout" would otherwise run when a later accept loads it.
      // ponytail: _cs_optout lasts 13 months, so accept-after-reject in one browser stays opted out.
      if (!accepted && document.getElementById("contentsquare")) {
        const w = window as Window & { _uxa?: unknown[] };
        (w._uxa ??= []).push(["optout"]);
      }
    };
    document.addEventListener("cookieyes_consent_update", onUpdate);
    return () => document.removeEventListener("cookieyes_consent_update", onUpdate);
  }, []);

  return granted;
}

// GTM blocks the main thread for about half a second on a phone, so it waits for the visitor's
// first interaction, or this long for someone who only reads the first screen.
const GTM_WAIT_MS = 8000;

// Campaign visits get it at once: their tags read these parameters from the landing URL, and
// a quick click to another page would lose them.
const CAMPAIGN_PARAM = /[?&](utm_\w+|gclid|gbraid|wbraid|dclid|gad_source|fbclid|msclkid|ttclid|li_fat_id)=/;

function useGtmReady(): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (CAMPAIGN_PARAM.test(location.search)) return setReady(true);
    const load = () => setReady(true);
    const stop = onFirstInteraction(load);
    const timer = setTimeout(load, GTM_WAIT_MS);
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, []);

  return ready;
}

export default function Analytics() {
  const pathname = usePathname();
  const analyticsConsent = useAnalyticsConsent();
  const gtmReady = useGtmReady();
  useEffect(noteArrival, []);
  if (NO_ANALYTICS.test(pathname)) return null;

  return (
    <>
      {/* Google Tag Manager's official snippet. Events pushed to dataLayer before it loads
          are kept and sent then. */}
      {gtmReady && (
        <Script id="gtm-init" strategy="afterInteractive">
        {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-PWF4XPXS');`}
        </Script>
      )}
      {/* Contentsquare (formerly Hotjar) — only after the visitor accepts
          Analytics cookies, and never before hydration (first paint, LCP). */}
      {analyticsConsent && (
        <Script
          id="contentsquare"
          src="https://t.contentsquare.net/uxa/5fd54f8d6cb73.js"
          strategy="afterInteractive"
        />
      )}
      {/* Google Tag Manager (noscript) */}
      <noscript>
        <iframe
          src="https://www.googletagmanager.com/ns.html?id=GTM-PWF4XPXS"
          height="0"
          width="0"
          style={{ display: "none", visibility: "hidden" }}
        />
      </noscript>
    </>
  );
}
