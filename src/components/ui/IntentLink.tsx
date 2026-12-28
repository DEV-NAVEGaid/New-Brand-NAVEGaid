"use client";

import { useState, type ComponentProps } from "react";
import { Link } from "@/i18n/routing";

/**
 * Link that prefetches its page when it is pointed at, touched or focused, not as soon as it
 * is on screen. For links on the first screen: prefetching a page also downloads its code,
 * so the header alone pulled the booking and contact pages into every page load.
 */
export function IntentLink({ onPointerEnter, onFocus, ...props }: ComponentProps<typeof Link>) {
  const [wanted, setWanted] = useState(false);

  return (
    <Link
      {...props}
      prefetch={wanted ? null : false}
      onPointerEnter={(event) => {
        setWanted(true);
        onPointerEnter?.(event);
      }}
      onFocus={(event) => {
        setWanted(true);
        onFocus?.(event);
      }}
    />
  );
}
