"use client";

import Link from "next/link";
import { OptimizedImage } from "@/components/ui/image";

/**
 * کارت کاور دسته — برای کاتالوگ، نمونه‌های اجرا، و هر جای سایت اصلی
 */
interface CategoryCoverCardProps {
  name?: string | null;
  image?: string | null;
  description?: string;
  href: string;
  className?: string;
  aspect?: string;
  priority?: boolean;
}

export default function CategoryCoverCard({
  name = "",
  image,
  description,
  href,
  className = "",
  aspect = "aspect-[4/3]",
  priority = false,
}: CategoryCoverCardProps) {
  return (
    <Link
      href={href}
      className={`group relative block overflow-hidden rounded-2xl border border-secondary/60 bg-card transition-all duration-500 hover:border-primary ${aspect} ${className}`}
    >
      {image ? (
        <OptimizedImage
          src={image}
          alt={name ?? ""}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="absolute inset-0 object-cover transition-transform duration-700 group-hover:scale-105"
          priority={priority}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-secondary/40">
          <span className="font-display text-lg font-bold text-muted-foreground">{name}</span>
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/35 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4 text-right lg:p-5">
        <h3 className="font-display text-base font-bold text-foreground lg:text-lg">{name}</h3>
        {description ? (
          <p className="mt-1 line-clamp-2 font-body text-[11px] leading-5 text-muted-foreground lg:text-xs">
            {description}
          </p>
        ) : null}
      </div>
    </Link>
  );
}
