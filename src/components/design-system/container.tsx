"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Unified container component.
 * Uses --ds-max / --ds-max-narrow and --ds-gutter from design tokens.
 */
interface ContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "narrow" | "full";
}

const Container = React.forwardRef<HTMLDivElement, ContainerProps>(
  ({ className, variant = "default", children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          "mx-auto",
          variant === "default" && "max-w-[var(--ds-max)]",
          variant === "narrow" && "max-w-[var(--ds-max-narrow)]",
          variant === "full" && "max-w-none",
          "px-[var(--ds-gutter)]",
          className,
        )}
        {...props}
      >
        {children}
      </div>
    );
  },
);
Container.displayName = "Container";

export { Container };
