"use client";

import type { ReactNode } from "react";
import { Link } from "@/i18n/routing";

type Common = { children: ReactNode; variant?: "light" | "dark"; className?: string };
type Props =
  | (Common & { as: "button"; onClick: () => void; href?: never })
  | (Common & { as: "link"; href: string; onClick?: never });

/**
 * Card-style button from the reference: label top-left, a hooked arrow bottom-right.
 * On hover the arrow nudges and the fill shifts slightly.
 */
export function ArrowButton(props: Props) {
  const { children, variant = "light", className = "" } = props;
  const tone =
    variant === "light"
      ? "bg-[#f1f1f1] text-[#242424] hover:bg-white"
      : "bg-[#242424] text-[#f1f1f1] hover:bg-black";
  const cls = `group font-geist relative flex h-[60px] w-[240px] flex-col justify-between rounded-xs px-3 pt-3 pb-2 text-left text-[13px] font-medium leading-none transition-colors duration-300 ${tone} ${className}`;

  const inner = (
    <>
      <span>{children}</span>
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="ml-auto size-4 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1 group-hover:translate-y-0.5"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
      >
        <path d="M5 4v9h13" />
        <path d="M14 9l4 4-4 4" />
      </svg>
    </>
  );

  if (props.as === "link") {
    return (
      <Link href={props.href} className={cls}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={props.onClick} className={cls}>
      {inner}
    </button>
  );
}
