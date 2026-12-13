/**
 * Bundled green chroma template photos shipped in the repo at
 * `public/images/templates/` (frontend public dir).
 *
 * Every install category maps to one of these photos of a real window with a
 * green curtain (roman, zebra, drape panels, vertical panel, roller,
 * pleated, …). Importing copies the photo into the uploads root as a JPEG so
 * the render pipeline can load it like any admin-uploaded template.
 *
 * Categories that share a mechanism (all five "drape" fabric categories)
 * reuse the drape photos; a horizontal flip gives each its own distinct
 * window while keeping the green fabric area identical in shape.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { uploadsRoot } from "../lib/uploadPaths.js";

export interface SourceTemplateSpec {
  /** File name inside the source templates directory. */
  file: string;
  /** Mirror the photo horizontally (distinct window, same green area). */
  flip?: boolean;
}

/** Per-category-slug source photos (install categories first). */
export const SOURCE_TEMPLATES_BY_SLUG: Record<string, SourceTemplateSpec> = {
  shade: { file: "Gemini_Generated_Image_dtyiy5dtyiy5dtyi.jpeg" },
  roman: { file: "Green Roman Blind in Minimalist Window.png" },
  pleated: { file: "Gemini_Generated_Image_qqk8v4qqk8v4qqk8.jpeg" },
  "turk-panel": { file: "Gemini_Generated_Image_otz39uotz39uotz3.jpeg" },
  roller: { file: "Gemini_Generated_Image_rraa2brraa2brraa.jpeg" },
  cubism: { file: "Gemini_Generated_Image_s9dt5rs9dt5rs9dt.jpeg" },
  printed: { file: "Gemini_Generated_Image_ezhx9kezhx9kezhx.jpeg" },
  aurora: { file: "Gemini_Generated_Image_6x8vkj6x8vkj6x8v.jpeg" },
  zebra: { file: "Gemini_Generated_Image_w2t95dw2t95dw2t9.jpeg" },
  silk: { file: "Gemini_Generated_Image_6x8vkj6x8vkj6x8v.jpeg", flip: true },
  velvet: { file: "Gemini_Generated_Image_j5kkh5j5kkh5j5kk.jpeg", flip: true },
  cotton: { file: "Gemini_Generated_Image_j5kkh5j5kkh5j5kk (1).jpeg" },
  sheer: { file: "Gemini_Generated_Image_dtyiy5dtyiy5dtyi (1).jpeg" },
  kitchen: { file: "Gemini_Generated_Image_2m3ib32m3ib32m3i.jpeg" },
  office: { file: "Gemini_Generated_Image_xjxia6xjxia6xjxi.jpeg" },
};

/** Fallback per curtain mechanism/style key. */
export const SOURCE_TEMPLATES_BY_MECHANISM: Record<string, SourceTemplateSpec> = {
  drape: { file: "Gemini_Generated_Image_j5kkh5j5kkh5j5kk.jpeg" },
  wave: { file: "Gemini_Generated_Image_j5kkh5j5kkh5j5kk.jpeg", flip: true },
  panel: { file: "Gemini_Generated_Image_otz39uotz39uotz3.jpeg" },
  roman: { file: "Green Roman Blind in Minimalist Window.png" },
  zebra: { file: "Gemini_Generated_Image_w2t95dw2t95dw2t9.jpeg" },
  "pleated-manual": { file: "Gemini_Generated_Image_qqk8v4qqk8v4qqk8.jpeg" },
  "pleated-chain": { file: "Gemini_Generated_Image_qqk8v4qqk8v4qqk8.jpeg", flip: true },
  "pleated-touch": { file: "Gemini_Generated_Image_qqk8v4qqk8v4qqk8.jpeg" },
  "pleated-day-night": { file: "Gemini_Generated_Image_2m7tg22m7tg22m7t.jpeg" },
  "pleated-sheer": { file: "Gemini_Generated_Image_dtyiy5dtyiy5dtyi (1).jpeg" },
  shade: { file: "Gemini_Generated_Image_dtyiy5dtyiy5dtyi.jpeg" },
  double: { file: "Gemini_Generated_Image_2m7tg22m7tg22m7t.jpeg", flip: true },
  roller: { file: "Gemini_Generated_Image_rraa2brraa2brraa.jpeg" },
};

export function sourceTemplateSpec(
  slug: string,
  mechanism?: string | null,
): SourceTemplateSpec | null {
  const key = String(slug || "").trim().toLowerCase();
  if (SOURCE_TEMPLATES_BY_SLUG[key]) return SOURCE_TEMPLATES_BY_SLUG[key];
  const mech = String(mechanism || "").trim().toLowerCase();
  return SOURCE_TEMPLATES_BY_MECHANISM[mech] || null;
}

/**
 * Locate the bundled source templates directory. The backend usually runs
 * from `backend/`, the frontend photos live in the repo-root `public/` dir.
 */
export function findSourceTemplatesDir(): string | null {
  const here = path.dirname(fileURLToPath(import.meta.url)); // backend/src/services
  const candidates = [
    process.env.SOURCE_TEMPLATES_DIR,
    path.join(here, "..", "..", "..", "public", "images", "templates"),
    path.join(process.cwd(), "public", "images", "templates"),
    path.join(process.cwd(), "..", "public", "images", "templates"),
  ].filter((p): p is string => Boolean(p));
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
        return path.resolve(candidate);
      }
    } catch {
      // keep searching
    }
  }
  return null;
}

export interface SourceTemplateImport {
  publicPath: string;
  sourceFile: string;
  flipped: boolean;
}

/**
 * Copy one bundled green photo into the uploads root (resized JPEG, optional
 * horizontal flip) and return its public path. Returns null when the source
 * directory/photo is not available in this deployment.
 */
export async function importSourceTemplate(opts: {
  slug: string;
  mechanism?: string | null;
}): Promise<SourceTemplateImport | null> {
  const spec = sourceTemplateSpec(opts.slug, opts.mechanism);
  if (!spec) return null;
  const dir = findSourceTemplatesDir();
  if (!dir) return null;
  const srcPath = path.join(dir, spec.file);
  if (!fs.existsSync(srcPath)) return null;

  const key = String(opts.slug || "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "") || "template";
  const fileName = `template-source-${key}${spec.flip ? "-flip" : ""}.jpg`;
  const dest = path.join(uploadsRoot(), fileName);
  const publicPath = `/uploads/${fileName}`;

  if (fs.existsSync(dest) && fs.statSync(dest).size > 1000) {
    return { publicPath, sourceFile: spec.file, flipped: Boolean(spec.flip) };
  }

  const sharp = (await import("sharp")).default;
  let pipeline = sharp(srcPath).resize(1400, undefined, {
    withoutEnlargement: true,
    kernel: sharp.kernel.lanczos3,
  });
  if (spec.flip) pipeline = pipeline.flop();
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  await pipeline.jpeg({ quality: 90, mozjpeg: true }).toFile(dest);
  return { publicPath, sourceFile: spec.file, flipped: Boolean(spec.flip) };
}
