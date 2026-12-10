"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Unified typography component built on design tokens.
 * Variants map to ds-* classes in globals.css.
 */
interface TextProps extends React.HTMLAttributes<HTMLSpanElement> {
  as?: "span" | "p" | "div";
  variant?:
    | "eyebrow"
    | "display"
    | "display-hero"
    | "title"
    | "subtitle"
    | "lead"
    | "body"
    | "meta"
    | "num"
    | "latin";
}

const Text = React.forwardRef<HTMLSpanElement, TextProps>(
  ({ as = "span", variant = "body", className, children, ...props }, ref) => {
    const variantMap: Record<string, string> = {
      eyebrow: "ds-eyebrow",
      display: "ds-display",
      "display-hero": "ds-display ds-display--hero",
      title: "ds-title",
      subtitle: "ds-subtitle",
      lead: "ds-lead",
      body: "ds-body",
      meta: "ds-meta",
      num: "ds-num",
      latin: "ds-latin",
    };

    const Comp = as as React.ElementType;
    return (
      <Comp ref={ref} className={cn(variantMap[variant], className)} {...props}>
        {children}
      </Comp>
    );
  },
);
Text.displayName = "Text";

export { Text };
