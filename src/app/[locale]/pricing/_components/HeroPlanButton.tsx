"use client";

import type { ReactNode } from "react";
import type { PlatformId } from "@/lib/data/pricing-wizard";

/** Event the wizard listens for: picks a platform as if its card in step 1 was clicked. */
export const SELECT_PLATFORM_EVENT = "pricing:select-platform";

/** Hero plan-card button. Selects the platform in the wizard, which then scrolls to step 2. */
export function HeroPlanButton({
  platform,
  className,
  children,
}: {
  platform: PlatformId;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        window.dispatchEvent(new CustomEvent<PlatformId>(SELECT_PLATFORM_EVENT, { detail: platform }));
      }}
    >
      {children}
    </button>
  );
}
