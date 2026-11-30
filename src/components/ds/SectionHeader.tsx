import { cn } from "@/lib/utils";

type SectionHeaderProps = {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "start" | "center";
  className?: string;
  as?: "h1" | "h2" | "h3";
};

export function SectionHeader({
  eyebrow,
  title,
  description,
  align = "start",
  className,
  as: Tag = "h2",
}: SectionHeaderProps) {
  return (
    <header
      className={cn(
        "ds-section-head",
        align === "center" && "ds-section-head--center",
        className,
      )}
    >
      {eyebrow ? <p className="ds-eyebrow">{eyebrow}</p> : null}
      <Tag className="ds-display">{title}</Tag>
      {description ? <p className="ds-lead">{description}</p> : null}
      <div className={cn("ds-rule--short", align === "start" && "mr-0 ml-auto")} aria-hidden />
    </header>
  );
}
