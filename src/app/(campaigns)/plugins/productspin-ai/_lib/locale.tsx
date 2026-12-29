"use client";

import { createContext, useContext } from "react";

export type ProductSpinLocale = "en" | "de";

/** One piece of copy in both languages, kept side by side so neither page can drift. */
export type Copy<T = string> = Record<ProductSpinLocale, T>;

const LocaleContext = createContext<ProductSpinLocale>("en");

export const ProductSpinLocaleProvider = LocaleContext.Provider;

export const useProductSpinLocale = () => useContext(LocaleContext);

/** Returns a function that picks the current page's language from a `Copy` pair. */
export function useTx() {
  const locale = useProductSpinLocale();
  return <T,>(copy: Copy<T>): T => copy[locale];
}
