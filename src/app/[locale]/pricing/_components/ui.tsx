import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/*
 * Pricing-page design primitives. The look follows an editorial "agency" system:
 * near-black ink on off-white paper, square corners, hairline rules instead of
 * shadows, small uppercase labels and large, tightly tracked light headings.
 */

export const INK = "#0D1F1F";
export const PAPER = "#FAFAFA";

/** Hairline-bordered grid: cells sit on a 1px line colour shown through `gap-px`. */
export const hairGrid = "grid gap-px bg-black/10 border border-black/10";
export const hairGridDark = "grid gap-px bg-white/10 border border-white/10";

/** Square primary button (light surface). */
export const btnInk =
  "group inline-flex items-center justify-center gap-3 h-12 px-6 bg-[var(--pf-ink,#0D1F1F)] text-[#FAFAFA] border border-[var(--pf-ink,#0D1F1F)] font-geist text-sm tracking-tight transition-colors duration-200 hover:bg-transparent hover:text-[#171719] disabled:opacity-50 disabled:pointer-events-none cursor-pointer";
/** Square primary button (dark surface). */
export const btnPaper =
  "group inline-flex items-center justify-center gap-3 h-12 px-6 bg-[#FAFAFA] text-[#171719] border border-[#FAFAFA] font-geist text-sm tracking-tight transition-colors duration-200 hover:bg-transparent hover:text-[#FAFAFA] disabled:opacity-50 disabled:pointer-events-none cursor-pointer";
/** Square outline button (dark surface). */
export const btnGhostDark =
  "group inline-flex items-center justify-center gap-3 h-12 px-6 border border-white/20 text-[#FAFAFA] font-geist text-sm tracking-tight transition-colors duration-200 hover:border-white/60 cursor-pointer";

/** Square outline button (light surface). */
export const btnGhost =
  "group inline-flex items-center justify-center gap-3 h-12 px-6 border border-black/15 text-[#171719] font-geist text-sm tracking-tight transition-colors duration-200 hover:border-black/40 cursor-pointer";

/** Small square arrow block that sits at the end of a button. */
export function ArrowBox({ dark = false }: { dark?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "-mr-3 ml-1 grid h-8 w-8 place-items-center transition-transform duration-200 group-hover:translate-x-0.5",
        dark ? "bg-white/10" : "bg-black/10",
      )}
    >
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
        <path d="M1 6h10M6.5 1.5 11 6l-4.5 4.5" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    </span>
  );
}

/** Uppercase micro label with a status dot, e.g. "● STEP 01". */
export function Eyebrow({
  children,
  dark = false,
  section = false,
  className,
}: {
  children: ReactNode;
  dark?: boolean;
  /** Section-heading eyebrow: uses the shared `section-eyebrow` size and brand colour on light surfaces. */
  section?: boolean;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "flex items-center gap-2 font-geist-mono font-medium uppercase tracking-[0.12em]",
        section ? "section-eyebrow" : "text-[11px]",
        dark ? "text-[#8C8E99]" : section ? "text-eyebrow" : "text-black/50",
        className,
      )}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 bg-[var(--pf-accent,#10b981)]" />
      {children}
    </p>
  );
}

/**
 * Splits translated step titles like "2. Shopify Store Build" into a step number
 * and the title, so the number can be rendered as a separate label.
 */
export function splitStep(title: string): { step: string | null; text: string } {
  const m = title.match(/^\s*(\d+)\.\s*(.+)$/);
  return m ? { step: m[1].padStart(2, "0"), text: m[2] } : { step: null, text: title };
}

/** "Step 02" / "Schritt 02" label for a translated step title, or null if it has no number. */
export function stepLabel(locale: string, title: string): string | null {
  const { step } = splitStep(title);
  return step ? `${locale === "de" ? "Schritt" : "Step"} ${step}` : null;
}

/**
 * Section header: label + large heading on the left, supporting copy on the right,
 * separated from the content below by a hairline.
 */
export function SectionHead({
  label,
  title,
  aside,
  dark = false,
  as: Tag = "h2",
  className,
}: {
  label: ReactNode;
  title: ReactNode;
  aside?: ReactNode;
  dark?: boolean;
  as?: "h1" | "h2";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid gap-6 border-b pb-10 md:pb-14 lg:grid-cols-12 lg:items-end lg:gap-10",
        dark ? "border-white/10" : "border-black/10",
        className,
      )}
    >
      <div className="lg:col-span-7">
        <Eyebrow dark={dark} section className="mb-5">
          {label}
        </Eyebrow>
        <Tag
          className={cn(
            "section-title tracking-[-0.03em] text-balance",
            dark ? "text-[#FAFAFA]" : "text-titleInk",
          )}
        >
          {title}
        </Tag>
      </div>
      {aside && (
        <div
          className={cn(
            "font-geist text-base leading-relaxed lg:col-span-5 lg:pb-2",
            dark ? "text-[#8C8E99]" : "text-black/55",
          )}
        >
          {aside}
        </div>
      )}
    </div>
  );
}

/** Square checkbox mark used by option rows. */
export function CheckMark({ on, dark = false }: { on: boolean; dark?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid h-4 w-4 shrink-0 place-items-center border transition-colors",
        on
          ? dark
            ? "border-[var(--pf-ink,#0D1F1F)] bg-[var(--pf-ink,#0D1F1F)] text-[#FAFAFA]"
            : "border-[#FAFAFA] bg-[#FAFAFA] text-[#171719]"
          : "border-black/25",
      )}
    >
      {on && (
        <svg width="9" height="9" viewBox="0 0 12 12" fill="none">
          <path d="M2 6.5 5 9.5 10 3" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      )}
    </span>
  );
}
