import { cn } from "@/lib/utils/cn";

/** Placeholder block shaped like the content it stands in for. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "rounded-md bg-ops-ink/6 motion-safe:animate-pulse",
        className,
      )}
    />
  );
}
