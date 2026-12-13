/**
 * Ensure every CurtainCategory has a chroma RenderTemplate keyed by category.slug.
 * Never overwrites an admin-uploaded template that still has a valid image on disk.
 *
 * Priority for a missing template:
 *  1) the bundled green source photo for the category (sourceTemplates.ts)
 *  2) a procedural chroma template generated from its mechanism geometry
 */
import path from "path";
import { prisma } from "../lib/prisma.js";
import { uploadFileExists } from "../lib/uploadPaths.js";
import { resolveStyle, type CurtainStyleKey } from "../lib/curtainStyles.js";
import { generateChromaTemplate } from "./templateGenerator.js";
import { importSourceTemplate } from "./sourceTemplates.js";

const uploadDir = process.env.UPLOAD_DIR || "./uploads";

function fileExists(image: string | null | undefined): boolean {
  return uploadFileExists(image);
}

async function upsertTemplate(slug: string, image: string) {
  const existing = await prisma.renderTemplate.findFirst({
    where: { style: slug },
    orderBy: { updatedAt: "desc" },
  });
  if (existing) {
    return prisma.renderTemplate.update({ where: { id: existing.id }, data: { image } });
  }
  return prisma.renderTemplate.create({ data: { style: slug, image } });
}

export async function ensureCategoryTemplate(slug: string, _force = false) {
  const key = String(slug || "")
    .trim()
    .toLowerCase();
  if (!key) return null;

  const existing = await prisma.renderTemplate.findFirst({
    where: { style: key },
    orderBy: { updatedAt: "desc" },
  });

  if (existing?.image && fileExists(existing.image)) {
    return existing;
  }

  const cat = await prisma.curtainCategory.findFirst({
    where: { slug: key },
    select: { mechanism: true },
  });
  const mechanism = (cat?.mechanism ||
    resolveStyle({ categorySlug: key, subcategory: null })) as CurtainStyleKey;

  // Bundled real green-window photo first (the photo library in
  // public/images/templates); procedural geometry is only a fallback.
  const sourced = await importSourceTemplate({ slug: key, mechanism });
  if (sourced) {
    return upsertTemplate(key, sourced.publicPath);
  }

  const gen = await generateChromaTemplate(mechanism, path.resolve(uploadDir));
  return upsertTemplate(key, gen.publicPath);
}

export function ensureCategoryTemplateBackground(slug: string, force = false) {
  ensureCategoryTemplate(slug, force).catch((e) =>
    console.warn("[categoryTemplate]", slug, e instanceof Error ? e.message : e)
  );
}

export interface CategoryTemplateReport {
  slug: string;
  status: string;
  image?: string;
}

export async function ensureAllCategoryTemplates(): Promise<CategoryTemplateReport[]> {
  const cats = await prisma.curtainCategory.findMany({
    select: { slug: true, name: true, mechanism: true },
    orderBy: { order: "asc" },
  });
  const report: CategoryTemplateReport[] = [];
  for (const c of cats) {
    if (!c.slug) continue;
    const before = await prisma.renderTemplate.findFirst({
      where: { style: c.slug },
      orderBy: { updatedAt: "desc" },
    });
    if (before?.image && fileExists(before.image)) {
      report.push({ slug: c.slug, status: "kept", image: before.image });
      continue;
    }
    try {
      const row = await ensureCategoryTemplate(c.slug, false);
      report.push({
        slug: c.slug,
        status: before ? "restored-file" : "created",
        image: row?.image,
      });
    } catch (e) {
      report.push({
        slug: c.slug,
        status: `error: ${e instanceof Error ? e.message : String(e)}`,
      });
    }
  }
  return report;
}

/**
 * Fill only the categories that have no usable template with their bundled
 * green source photo. Existing admin uploads are never overwritten, and no
 * procedural template is generated — categories without a matching source
 * photo are reported as "no-source" so the admin can upload one manually.
 */
export async function seedMissingSourceTemplates(): Promise<CategoryTemplateReport[]> {
  const cats = await prisma.curtainCategory.findMany({
    select: { slug: true, name: true, mechanism: true },
    orderBy: { order: "asc" },
  });
  const report: CategoryTemplateReport[] = [];
  for (const c of cats) {
    if (!c.slug) continue;
    const slug = c.slug.toLowerCase();
    const before = await prisma.renderTemplate.findFirst({
      where: { style: slug },
      orderBy: { updatedAt: "desc" },
    });
    if (before?.image && fileExists(before.image)) {
      report.push({ slug, status: "kept", image: before.image });
      continue;
    }
    try {
      const mechanism =
        c.mechanism || resolveStyle({ categorySlug: slug, subcategory: null });
      const sourced = await importSourceTemplate({ slug, mechanism });
      if (!sourced) {
        report.push({ slug, status: "no-source" });
        continue;
      }
      const row = await upsertTemplate(slug, sourced.publicPath);
      report.push({
        slug,
        status: before ? "restored-from-source" : "seeded-from-source",
        image: row.image,
      });
    } catch (e) {
      report.push({
        slug,
        status: `error: ${e instanceof Error ? e.message : String(e)}`,
      });
    }
  }
  return report;
}
