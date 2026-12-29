"use client";

import { useEffect } from "react";
import { useParams } from "next/navigation";

export default function DocumentLanguage({ initial }: { initial: string }) {
  // Campaign pages (/plugins, /de/plugins) have no [locale] segment: keep their layout's language.
  const { locale = initial } = useParams();

  useEffect(() => {
    // The root layout persists during client-side locale navigation.
    document.documentElement.lang = locale === "de" ? "de" : "en";
  }, [locale]);

  return null;
}
