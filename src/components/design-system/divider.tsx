"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Unified divider built on --ds-border-subtle and --ds-gold-line.
 */
interface DividerProps extends React.HTMLAttributes<HTMLHRElement> {
  variant?: "default" | "short" | "gold";
}

const Divider = React.forwardRef<HTMLHRElement, DividerProps>(
  ({ className, variant = "default", ...props }, ref) => {
    return (
      <hr
        ref={ref}
        className={cn(
          "h-[1px] w-full border-0",
          variant === "default" &&
            "background-[hsl(var(--border)/0.72)]",
          variant === "short" &&
            "h-[1px] w-[3.25rem] mx-auto background-linear-gradient(90deg,transparent,hsl(var(--primary)/0.85),transparent)",
          variant === "gold" &&
            "h-[1px] w-full background-[hsl(var(--border))]",
          className,
        )}
        {...props}
      />
    );
  },
);
Divider.displayName = "Divider";

export { Divider };
