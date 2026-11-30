import { cn } from "@/lib/utils";
import type { HTMLAttributes } from "react";
import { Container } from "./Container";

type SectionProps = HTMLAttributes<HTMLElement> & {
  tight?: boolean;
  flush?: boolean;
  containerClassName?: string;
  bare?: boolean;
};

export function Section({
  className,
  tight,
  flush,
  bare,
  containerClassName,
  children,
  ...props
}: SectionProps) {
  return (
    <section
      className={cn(
        "ds-section",
        tight && "ds-section--tight",
        flush && "ds-section--flush",
        className,
      )}
      {...props}
    >
      {bare ? children : <Container className={containerClassName}>{children}</Container>}
    </section>
  );
}
