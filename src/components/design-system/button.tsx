"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Unified button component for Antic Curtain.
 *
 * Built on the design tokens in src/app/globals.css:
 *   --primary (antique gold), --background, --foreground, --border, --ring
 *
 * Variants:
 *   primary   — solid gold CTA
 *   outline   — transparent with border
 *   ghost     — text-only, primary color
 *   destructive — error actions
 *
 * Sizes: sm, default, lg, block
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border font-display font-bold transition-[background-color,border-color,color,transform,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer",
  {
    variants: {
      variant: {
        primary:
          "border-transparent bg-primary text-primary-foreground shadow-[0_12px_30px_-18px_hsl(var(--primary)/0.8)] hover:bg-accent hover:border-accent hover:shadow-[0_12px_30px_-18px_hsl(var(--accent)/0.8)] active:translate-y-[1px]",
        outline:
          "border-border/60 bg-transparent text-foreground hover:border-primary/80 hover:bg-primary/6 hover:text-primary",
        ghost:
          "border-transparent bg-transparent text-primary hover:bg-primary/8 hover:text-accent",
        destructive:
          "border-destructive/40 bg-destructive/10 text-destructive hover:border-destructive hover:bg-destructive/20",
        secondary:
          "border-border/60 bg-secondary text-secondary-foreground hover:bg-secondary/80 hover:text-foreground",
      },
      size: {
        sm: "min-h-[2.5rem] px-3 py-1 text-xs",
        default: "min-h-[2.85rem] px-4 py-2 text-sm",
        lg: "min-h-[3.25rem] px-6 py-2.5 text-base",
        icon: "min-h-[2.75rem] min-w-[2.75rem] px-0",
        block: "w-full",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  },
);

export type ButtonProps = React.ComponentPropsWithoutRef<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  };

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
