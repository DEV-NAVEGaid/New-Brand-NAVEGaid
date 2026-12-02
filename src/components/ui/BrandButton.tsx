import { cn } from "@/lib/utils/cn";
import { type VariantProps, cva } from "class-variance-authority";
import { ButtonHTMLAttributes, forwardRef } from "react";

const buttonVariants = cva(
  "inline-flex items-center justify-center rounded-xs font-semibold transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none",
  {
    variants: {
      variant: {
        primary:
          "bg-btnDark text-white hover:bg-gray-700 shadow-md hover:shadow-lg",
        secondary:
          "bg-white border border-borderGray text-gray-900 hover:bg-bgDark hover:border-bgDark hover:text-white",
        accent: "bg-accentGreen text-bgDark hover:bg-green-400",
        ghost: "bg-transparent text-gray-900 hover:bg-bgDark hover:text-white",
      },
      size: {
        sm: "px-4 py-2 text-sm",
        md: "px-6 py-3 text-base",
        lg: "px-8 py-4 text-lg",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const BrandButton = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);

BrandButton.displayName = "BrandButton";

export default BrandButton;
