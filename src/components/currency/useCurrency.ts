"use client";

import { useCallback, useSyncExternalStore } from "react";
import { useLocale } from "next-intl";
import { convertPrices, isCurrency, type Currency, type Rates } from "@/lib/currency/convert";

const STORAGE_KEY = "navegaid-currency";

interface CurrencyState {
  /** What the visitor picked. */
  choice: Currency;
  rates: Rates | null;
  /** The rates could not be loaded, so prices stay in euros. */
  failed: boolean;
}

// Pages are prerendered in euros; the remembered choice is applied after hydration.
const INITIAL: CurrencyState = { choice: "EUR", rates: null, failed: false };
let state = INITIAL;
let started = false;
let loading = false;
const listeners = new Set<() => void>();

function update(next: Partial<CurrencyState>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

async function loadRates() {
  if (state.rates || loading) return;
  loading = true;
  try {
    const response = await fetch("/api/exchange-rates");
    const { rates } = (await response.json()) as { rates: Rates | null };
    update({ rates, failed: !rates });
  } catch {
    update({ failed: true });
  } finally {
    loading = false;
  }
}

function choose(choice: Currency) {
  update({ choice, failed: false });
  try {
    localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // Storage is blocked: the choice lasts until the page is reloaded.
  }
  if (choice !== "EUR") void loadRates();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!started) {
    started = true;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (isCurrency(saved) && saved !== "EUR") {
        update({ choice: saved });
        void loadRates();
      }
    } catch {
      // Storage is blocked: prices stay in euros.
    }
  }
  return () => {
    listeners.delete(listener);
  };
}

export function useCurrency() {
  const locale = useLocale();
  const { choice, rates, failed } = useSyncExternalStore(
    subscribe,
    () => state,
    () => INITIAL,
  );
  /** Shows a text's euro prices in the chosen currency (unchanged for euros, or without rates). */
  const convert = useCallback(
    (text: string) => (choice === "EUR" || !rates ? text : convertPrices(text, choice, rates, locale)),
    [choice, rates, locale],
  );
  return { choice, choose, convert, failed };
}
