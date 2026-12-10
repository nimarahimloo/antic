"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Unified grid component built on --ds-grid gap scale.
 * Default: 1 column on mobile, 2 columns at sm, 3 at lg, 4 at xl.
 */
interface GridProps extends React.HTMLAttributes<HTMLDivElement> {
  cols?: 1 | 2 | 3 | 4 | 5 | 6;
  gap?: "sm" | "default" | "lg";
}

const Grid = React.forwardRef<HTMLDivElement, GridProps>(
  ({ className, cols = 2, gap = "default", children, ...props }, ref) => {
    const colMap = {
      1: "grid-cols-1",
      2: "grid-cols-2",
      3: "grid-cols-3",
      4: "grid-cols-4",
      5: "grid-cols-5",
      6: "grid-cols-6",
    };
    const gapMap = {
      sm: "gap-[var(--space-4)]",
      default: "gap-[var(--space-5)]",
      lg: "gap-[var(--space-6)]",
    };

    return (
      <div
        ref={ref}
        className={cn(
          "grid gap-4 sm:gap-5 lg:gap-6",
          colMap[cols],
          gapMap[gap],
          className,
        )}
        {...props}
      >
        {children}
      </div>
    );
  },
);
Grid.displayName = "Grid";

export { Grid };
