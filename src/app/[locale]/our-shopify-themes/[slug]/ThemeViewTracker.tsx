"use client";

import { useEffect } from "react";

/** Counts a visit once per browser session per theme. Renders nothing. */
export default function ThemeViewTracker({ slug }: { slug: string }) {
  useEffect(() => {
    const key = `theme-viewed:${slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Storage blocked (private mode): still count, just possibly twice.
    }
    fetch("/api/themes/view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug }),
      keepalive: true,
    }).catch(() => {});
  }, [slug]);

  return null;
}
