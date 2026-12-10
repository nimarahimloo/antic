"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Unified badge component.
 * Built on tokens: --primary, --border, --background, --muted
 */
const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-full border px-2.5 py-0.5 text-xs font-display font-bold transition-colors duration-200",
  {
    variants: {
      variant: {
        default: "border-primary/30 bg-primary/8 text-primary",
        secondary: "border-border/60 bg-card/50 text-muted-foreground",
        outline: "border-border/60 bg-transparent text-foreground/80",
        accent: "border-accent/30 bg-accent/10 text-accent-foreground",
        destructive:
          "border-destructive/30 bg-destructive/10 text-destructive",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant, ...props }, ref) => {
    return (
      <span
        ref={ref}
        className={cn(badgeVariants({ variant, className }))}
        {...props}
      />
    );
  },
);
Badge.displayName = "Badge";

export { Badge, badgeVariants };
