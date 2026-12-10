import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type SectionHeaderProps = {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  align?: "start" | "center";
  className?: string;
  as?: "h1" | "h2" | "h3";
  actions?: ReactNode;
};

export function SectionHeader({
  eyebrow,
  title,
  description,
  align = "start",
  className,
  as: Tag = "h2",
  actions,
}: SectionHeaderProps) {
  return (
    <header
      className={cn(
        "ds-section-head",
        align === "center" && "ds-section-head--center",
        actions ? "max-w-none" : undefined,
        className,
      )}
    >
      <div
        className={cn(
          "flex flex-col gap-5 md:flex-row md:items-end md:justify-between",
          align === "center" && "md:flex-col md:items-center",
        )}
      >
        <div className="ds-stack-sm min-w-0">
          {eyebrow ? <p className="ds-eyebrow">{eyebrow}</p> : null}
          <Tag className="ds-display">{title}</Tag>
          {description ? <p className="ds-lead">{description}</p> : null}
        </div>
        {actions ? <div className="shrink-0">{actions}</div> : null}
      </div>
    </header>
  );
}
