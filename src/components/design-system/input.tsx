"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Unified input component.
 * Built on tokens: --background, --border, --foreground, --muted-foreground, --ring
 * iOS: font-size 16px on mobile to prevent zoom.
 */
const inputVariants = cva(
  "flex h-10 w-full rounded-md border border-border bg-background/60 text-foreground placeholder:text-muted-foreground/75 focus-visible:outline-none focus-visible:border-primary/75 focus-visible:ring-1 focus-visible:ring-ring transition-[border-color,background-color] duration-200 disabled:cursor-not-allowed disabled:opacity-50",
  {
    variants: {
      inputSize: {
        sm: "h-8 px-2.5 text-xs",
        default: "h-10 px-3 py-1 text-sm",
        lg: "h-11 px-3.5 py-1.5 text-base",
      },
    },
    defaultVariants: {
      inputSize: "default",
    },
  },
);

interface InputProps
  extends Omit<React.ComponentPropsWithoutRef<"input">, "size">,
    VariantProps<typeof inputVariants> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, inputSize, type, ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        className={cn(inputVariants({ inputSize, className }))}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input, inputVariants };
