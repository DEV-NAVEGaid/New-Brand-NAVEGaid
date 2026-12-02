"use client";

import { useEffect, useState } from "react";

// Network Information API is not in standard TS lib
declare global {
  interface Navigator {
    deviceMemory?: number;
    connection?: { effectiveType?: string };
  }
}

export function usePerformanceMode(): boolean {
  const [isLiteMode, setIsLiteMode] = useState(false);

  useEffect(() => {
    const lowCPU =
      navigator.hardwareConcurrency !== undefined &&
      navigator.hardwareConcurrency <= 4;
    const lowRAM =
      navigator.deviceMemory !== undefined && navigator.deviceMemory <= 4;
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const slowNetwork =
      navigator.connection?.effectiveType === "2g" ||
      navigator.connection?.effectiveType === "3g";

    setIsLiteMode(lowCPU || lowRAM || prefersReduced || !!slowNetwork);
  }, []);

  return isLiteMode;
}
