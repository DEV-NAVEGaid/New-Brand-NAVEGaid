import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils/cn"

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-[3px] text-[13px] font-medium leading-tight",
  {
    variants: {
      variant: {
        default: "bg-ops-ink/[0.06] text-ops-ink/70",
        sent: "bg-[#ECFDF3] text-[#067647]",
        active: "bg-[#ECFDF3] text-[#067647]",
        revoked: "bg-[#FEF3F2] text-[#B42318]",
        failed: "bg-[#FEF3F2] text-[#B42318]",
        pending: "bg-[#FFFAEB] text-[#B54708]",
        queued: "bg-[#FFFAEB] text-[#B54708]",
        queued_for_retry: "bg-[#FFFAEB] text-[#B54708]",
        archived: "bg-ops-ink/[0.06] text-ops-muted",
        cta: "bg-ops-ink text-white before:hidden",
        contact: "bg-ops-ink/5 text-ops-ink before:hidden",
        outline: "border border-ops-line text-ops-ink before:hidden",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
