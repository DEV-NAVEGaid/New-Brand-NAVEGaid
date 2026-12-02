"use client";

import { useEffect } from "react";
import { useParams } from "next/navigation";

export default function DocumentLanguage() {
  const { locale } = useParams();

  useEffect(() => {
    // The root layout persists during client-side locale navigation.
    document.documentElement.lang = locale === "de" ? "de" : "en";
  }, [locale]);

  return null;
}
