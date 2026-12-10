"use client";

import { OptimizedImage } from "@/components/ui/image";
import Link from "next/link";

interface Project {
  id: string;
  title: string;
  cover_image?: string;
  subcategory?: string;
  [key: string]: unknown;
}

interface ProjectCardProps {
  project: Project;
  className?: string;
  priority?: boolean;
}

export default function ProjectCard({ project, className = "", priority = false }: ProjectCardProps) {
  return (
    <Link
      href={`/projects/${project.id}`}
      className={`group block overflow-hidden rounded-2xl border border-border/70 bg-card transition-colors hover:border-primary/45 ${className}`}
    >
      <div className="relative aspect-[4/3] overflow-hidden">
        {project.cover_image ? (
          <OptimizedImage
            src={project.cover_image}
            alt={project.title}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-700 group-hover:scale-105"
            priority={priority}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-secondary/40">
            <span className="font-display text-sm font-bold text-muted-foreground">{project.title}</span>
          </div>
        )}
        <div className="ds-scrim" />
        <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4">
          <span className="mb-1.5 block font-body text-xs tracking-[0.14em] text-primary/90">
            نمونه اجرا
          </span>
          <h3 className="line-clamp-2 font-display text-sm font-bold leading-6 text-foreground transition-colors group-hover:text-primary sm:text-base">
            {project.title}
          </h3>
        </div>
      </div>
      {project.subcategory ? (
        <p className="line-clamp-1 px-3.5 py-2.5 font-body text-xs text-muted-foreground sm:px-4">
          {project.subcategory}
        </p>
      ) : null}
    </Link>
  );
}
