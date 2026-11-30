import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-display text-sm font-bold transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "rounded-full bg-primary text-primary-foreground shadow-[0_0_0_0_rgba(201,162,39,0)] hover:bg-[#E8C547] hover:shadow-[0_8px_30px_-8px_rgba(201,162,39,0.55)] hover:-translate-y-px",
        gold:
          "rounded-full bg-primary text-primary-foreground shadow-[0_0_0_0_rgba(201,162,39,0)] hover:bg-[#E8C547] hover:shadow-[0_8px_30px_-8px_rgba(201,162,39,0.55)] hover:-translate-y-px",
        destructive:
          "rounded-full bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        outline:
          "rounded-full border border-primary/55 bg-transparent text-primary hover:border-[#E8C547] hover:bg-primary/10",
        secondary:
          "rounded-full border border-secondary bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost:
          "rounded-full text-foreground/85 hover:bg-secondary/60 hover:text-primary",
        link: "rounded-none text-primary underline-offset-4 hover:underline font-body font-semibold",
      },
      size: {
        default: "h-11 px-7 py-2.5",
        sm: "h-9 rounded-full px-4 text-xs",
        lg: "h-12 rounded-full px-9 text-base",
        icon: "h-10 w-10 rounded-full",
      },
    },
    defaultVariants: {
      variant: "default",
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
