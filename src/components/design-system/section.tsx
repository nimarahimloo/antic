"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Unified section wrapper built on design tokens:
 *   --ds-section-y (vertical padding), --ds-gutter (horizontal padding)
 *
 * Variants:
 *   default   — full vertical padding
 *   tight     — reduced vertical padding (for compact rails)
 *   flush     — no vertical padding
 *   line      — top hairline separator
 *   band      — card/20 background for alternating sections
 */
interface SectionProps
  extends React.ComponentPropsWithRef<"section"> {
  variant?: "default" | "tight" | "flush" | "line" | "band";
}

const Section = React.forwardRef<HTMLDivElement, SectionProps>(
  ({ className, variant = "default", children, ...props }, ref) => {
    return (
      <section
        ref={ref}
        className={cn(
          "relative",
          variant === "default" && `py-[var(--ds-section-y)]`,
          variant === "tight" &&
            "py-[clamp(2.25rem,4.6vw,3.75rem)]",
          variant === "flush" && "py-0",
          variant === "line" &&
            "py-[var(--ds-section-y)] border-t border-border-subtle",
          variant === "band" &&
            "py-[var(--ds-section-y)] bg-card/20",
          className,
        )}
        {...props}
      >
        {children}
      </section>
    );
  },
);
Section.displayName = "Section";

export { Section };
