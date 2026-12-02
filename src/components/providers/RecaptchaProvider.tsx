"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Script from "next/script";

declare global {
  interface Window {
    grecaptcha?: {
      ready: (cb: () => void) => void;
      execute: (siteKey: string, opts: { action: string }) => Promise<string>;
    };
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;
const PLACEHOLDER = "your_recaptcha_site_key_here";
const isConfigured = !!SITE_KEY && SITE_KEY !== PLACEHOLDER;

interface RecaptchaCtxValue {
  /** Force the reCAPTCHA script to start loading (safe to call repeatedly). */
  prime: () => void;
  /** True once the script tag has been rendered into the DOM. */
  isPrimed: boolean;
}

const RecaptchaCtx = createContext<RecaptchaCtxValue | null>(null);

/**
 * Interaction-triggered reCAPTCHA v3 loader.
 *
 * The Google script (~80KB) is only injected into the DOM after the first
 * real user-intent signal (pointer, key, touch, or scroll) on the page.
 * Visitors who bounce from a page that wraps this provider never incur
 * the third-party request. Consumers of the `useRecaptcha()` hook also
 * trigger a prime() implicitly when they call `execute()`, so a
 * keyboard-only user who tabs straight to a form still gets a token.
 */
export function RecaptchaProvider({ children }: { children: ReactNode }) {
  const [isPrimed, setIsPrimed] = useState(false);

  const prime = useCallback(() => setIsPrimed(true), []);

  useEffect(() => {
    if (!isConfigured || isPrimed) return;
    const onIntent = () => setIsPrimed(true);
    const opts: AddEventListenerOptions = { passive: true, once: true };
    window.addEventListener("pointerdown", onIntent, opts);
    window.addEventListener("keydown", onIntent, opts);
    window.addEventListener("touchstart", onIntent, opts);
    window.addEventListener("scroll", onIntent, opts);
    return () => {
      window.removeEventListener("pointerdown", onIntent);
      window.removeEventListener("keydown", onIntent);
      window.removeEventListener("touchstart", onIntent);
      window.removeEventListener("scroll", onIntent);
    };
  }, [isPrimed]);

  if (!isConfigured) {
    return <>{children}</>;
  }

  return (
    <RecaptchaCtx.Provider value={{ prime, isPrimed }}>
      {isPrimed && (
        <Script
          src={`https://www.google.com/recaptcha/api.js?render=${SITE_KEY}`}
          strategy="lazyOnload"
        />
      )}
      {children}
    </RecaptchaCtx.Provider>
  );
}

/**
 * Wait for `window.grecaptcha` to finish initializing. Resolves `true`
 * once `grecaptcha.ready()` fires, `false` if the timeout elapses first.
 */
function waitForGrecaptchaReady(timeoutMs = 3000): Promise<boolean> {
  return new Promise((resolve) => {
    const start = Date.now();
    const attempt = () => {
      if (typeof window !== "undefined" && window.grecaptcha?.ready) {
        window.grecaptcha.ready(() => resolve(true));
        return;
      }
      if (Date.now() - start > timeoutMs) {
        resolve(false);
        return;
      }
      setTimeout(attempt, 80);
    };
    attempt();
  });
}

/**
 * Hook for consumers. Returns an `execute(action)` fn that resolves to a
 * reCAPTCHA v3 token, or `null` if reCAPTCHA isn't configured or fails
 * to load in time. Calling `execute()` auto-primes the provider, so a
 * user who submits without any prior interaction still gets a token
 * (provided the script loads within ~3s).
 */
export function useRecaptcha(): {
  execute: (action: string) => Promise<string | null>;
  isPrimed: boolean;
} {
  const ctx = useContext(RecaptchaCtx);

  const execute = useCallback(
    async (action: string): Promise<string | null> => {
      if (!isConfigured || !SITE_KEY) return null;
      // Ensure the script is (or soon will be) in the DOM.
      ctx?.prime();
      const ready = await waitForGrecaptchaReady(3000);
      if (!ready || !window.grecaptcha?.execute) return null;
      try {
        return await window.grecaptcha.execute(SITE_KEY, { action });
      } catch {
        return null;
      }
    },
    [ctx],
  );

  return {
    execute,
    isPrimed: ctx?.isPrimed ?? false,
  };
}
