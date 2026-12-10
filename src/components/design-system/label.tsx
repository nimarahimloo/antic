"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Unified form label.
 */
const Label = React.forwardRef<HTMLLabelElement, React.ComponentPropsWithoutRef<"label">>(
  ({ className, ...props }, ref) => {
    return (
      <label
        ref={ref}
        className={cn(
          "mb-1.5 block font-body text-xs font-medium text-muted-foreground",
          className,
        )}
        {...props}
      />
    );
  },
);
Label.displayName = "Label";

export { Label };
