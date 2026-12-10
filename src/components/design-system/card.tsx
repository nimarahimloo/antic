"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Unified card component built on design tokens:
 *   --card, --card-foreground, --border, --radius
 *
 * Variants:
 *   default     — subtle border, soft shadow
 *   interactive — hover lift + gold border
 *   elevated    — stronger shadow for hero/feature areas
 *   outline     — border only, no shadow
 */
interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "interactive" | "elevated" | "outline";
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = "default", ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          "rounded-xl border border-border/60 bg-card transition-[border-color,transform,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          variant === "default" &&
            "shadow-[var(--ds-shadow-soft)] border-border/70",
          variant === "interactive" &&
            "hover:border-primary/50 hover:-translate-y-[3px] hover:shadow-[var(--ds-shadow-gold)]",
          variant === "elevated" &&
            "shadow-[var(--ds-shadow-soft)] border-transparent bg-card/80 backdrop-blur-sm",
          variant === "outline" &&
            "border-border/50 shadow-none",
          className,
        )}
        {...props}
      />
    );
  },
);
Card.displayName = "Card";

interface CardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
}

const CardHeader = ({
  className,
  ...props
}: CardHeaderProps) => {
  return (
    <div
      className={cn("flex flex-col space-y-1.5 p-5 sm:p-6", className)}
      {...props}
    />
  );
};
CardHeader.displayName = "CardHeader";

interface CardTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {
  className?: string;
}

const CardTitle = ({
  className,
  ...props
}: CardTitleProps) => {
  return (
    <h3
      className={cn("font-display text-base font-bold leading-none tracking-tight text-foreground sm:text-lg", className)}
      {...props}
    />
  );
};
CardTitle.displayName = "CardTitle";

interface CardDescriptionProps extends React.HTMLAttributes<HTMLParagraphElement> {
  className?: string;
}

const CardDescription = ({
  className,
  ...props
}: CardDescriptionProps) => {
  return (
    <p
      className={cn("font-body text-sm text-muted-foreground leading-7", className)}
      {...props}
    />
  );
};
CardDescription.displayName = "CardDescription";

interface CardContentProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
}

const CardContent = ({
  className,
  ...props
}: CardContentProps) => {
  return (
    <div className={cn("p-5 pt-0 sm:p-6 sm:pt-0", className)} {...props} />
  );
};
CardContent.displayName = "CardContent";

interface CardFooterProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
}

const CardFooter = ({
  className,
  ...props
}: CardFooterProps) => {
  return (
    <div
      className={cn("flex items-center p-5 pt-0 sm:p-6 sm:pt-0", className)}
      {...props}
    />
  );
};
CardFooter.displayName = "CardFooter";

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
