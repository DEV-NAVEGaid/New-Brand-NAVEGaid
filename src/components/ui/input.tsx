import * as React from "react"

import { cn } from "@/lib/utils/cn"

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-lg border border-ops-line bg-white px-3 text-sm text-ops-ink placeholder:text-ops-muted/70 transition-[border-color,box-shadow] focus:outline-hidden focus:border-ops-ink/50 focus:ring-2 focus:ring-ops-ink/10 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
