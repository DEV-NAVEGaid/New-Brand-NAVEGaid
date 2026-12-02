"use client";

let gsapPromise: Promise<typeof import("@/lib/utils/animation")> | null = null;

export function loadGSAP() {
  if (!gsapPromise) {
    gsapPromise = import("@/lib/utils/animation");
  }
  return gsapPromise;
}
