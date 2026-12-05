import { Router } from "express";
import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { sendError, HttpError } from "../lib/errors.js";
import { routeParam } from "../lib/routeParams.js";
import { requireAdmin, type AuthedRequest } from "../middleware/auth.js";
import { syncMediaUsage } from "../lib/mediaSync.js";

const router = Router();

function parseJson<T>(s: string | null | undefined, fallback: T): T {
  if (!s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

type CatalogProductRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  gallery: string | null;
  categoryId: string | null;
  curtainCategoryId: string | null;
  visible: boolean;
  ribbon: string | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  collectionIds?: string[];
};

function toStoreProduct(row: CatalogProductRow) {
  const gallery = parseJson<unknown[]>(row.gallery, []).filter(
    (value): value is string => typeof value === "string" && value.trim().length > 0,
  );
  const imageUrls = [row.image, ...gallery].filter(
    (value): value is string => typeof value === "string" && value.trim().length > 0,
  );

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description || "",
    plainDescription: row.description || "",
    image: row.image || undefined,
    images: imageUrls,
    visible: row.visible,
    productType: "PHYSICAL",
    mainCategoryId: row.categoryId || undefined,
    categoryId: row.categoryId || undefined,
    curtainCategoryId: row.curtainCategoryId || undefined,
    collectionIds: row.collectionIds || [],
    media: {
      main: row.image
        ? { image: { url: row.image, altText: row.name } }
        : undefined,
      itemsInfo: {
        items: imageUrls.map((url) => ({
          image: { url },
          url,
          altText: row.name,
        })),
      },
    },
    ribbon: row.ribbon ? { name: row.ribbon } : undefined,
    sortOrder: row.sortOrder,
    createdDate: row.createdAt.toISOString(),
    updatedDate: row.updatedAt.toISOString(),
  };
}

async function getProductCollectionIds(productId: string): Promise<string[]> {
  const rels = await prisma.collectionProduct.findMany({
    where: { productId },
    select: { collectionId: true },
  });
  return rels.map((r) => r.collectionId);
}

async function validateCollectionsExist(db: any, collectionIds: string[]): Promise<void> {
  if (!collectionIds.length) return;
  const existing = await db.collection.findMany({
    where: { id: { in: collectionIds } },
    select: { id: true },
  });
  if (existing.length !== collectionIds.length) {
    throw new HttpError(400, "One or more collection IDs do not exist");
  }
}

async function writeProductCollectionRelations(
  db: any,
  productId: string,
  collectionIds: string[],
): Promise<void> {
  await db.collectionProduct.deleteMany({ where: { productId } });
  for (const collectionId of collectionIds) {
    await db.collectionProduct.create({
      data: { collectionId, productId },
    });
  }
}

function toStoreCategory(row: {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  visible: boolean;
  order: number;
}) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description || "",
    image: row.image ? { url: row.image } : undefined,
    visible: row.visible,
    order: row.order,
  };
}

router.get("/products", async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 24, 100);
    const skip = Number(req.query.cursor) || 0;
    const categoryId = req.query.categoryId as string | undefined;
    const curtainCategorySlug = req.query.curtainCategorySlug as string | undefined;
    const search = (req.query.search as string) || "";
    const sort = (req.query.sort as string) || "featured";

    const where: Prisma.ProductWhereInput = { visible: true };
    if (categoryId) where.categoryId = categoryId;
    if (curtainCategorySlug) {
      where.curtainCategory = { is: { slug: curtainCategorySlug } };
    }
    if (search.trim()) {
      where.OR = [
        { name: { contains: search.trim() } },
        { description: { contains: search.trim() } },
      ];
    }

    let orderBy: Prisma.ProductOrderByWithRelationInput = { sortOrder: "asc" };
    if (sort === "name") orderBy = { name: "asc" };
    else if (sort === "newest") orderBy = { createdAt: "desc" };

    const [rows, total] = await Promise.all([
      prisma.product.findMany({ where, orderBy, take: limit, skip }),
      prisma.product.count({ where }),
    ]);

    const nextCursor = skip + limit < total ? String(skip + limit) : null;
    res.json({
      products: rows.map(toStoreProduct),
      nextCursor,
    });
  } catch (err) {
    sendError(res, err);
  }
});

router.get("/products/count", async (_req, res) => {
  try {
    const count = await prisma.product.count({ where: { visible: true } });
    res.json({ count });
  } catch (err) {
    sendError(res, err);
  }
});

router.get("/products/slug/:slug", async (req, res) => {
  try {
    const row = await prisma.product.findUnique({ where: { slug: req.params.slug } });
    if (!row || !row.visible) return res.json({ product: null });
    res.json({ product: toStoreProduct(row) });
  } catch (err) {
    sendError(res, err);
  }
});

router.get("/products/id/:id", async (req, res) => {
  try {
    const row = await prisma.product.findUnique({ where: { id: routeParam(req, "id") } });
    if (!row || !row.visible) return res.json({ product: null });
    res.json({ product: toStoreProduct(row) });
  } catch (err) {
    sendError(res, err);
  }
});

/**
 * GET /api/catalog/categories
 *
 * دسته‌های **فروشگاه اکسسوری** (ShopCategory).
 * دسته‌های کاتالوگ پرده (CurtainCategory) از مسیر
 * `/api/entities/CurtainCategory` سرو می‌شوند — این دو دامنه از هم جدا هستند.
 */
router.get("/categories", async (_req, res) => {
  try {
    const rows = await prisma.shopCategory.findMany({
      orderBy: { order: "asc" },
    });
    res.json({
      categories: rows.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description || "",
        image: c.image ? { url: c.image } : undefined,
        visible: c.visible,
        order: c.order,
      })),
    });
  } catch (err) {
    sendError(res, err);
  }
});

router.get("/admin/products", requireAdmin, async (_req: AuthedRequest, res) => {
  try {
    const rows = await prisma.product.findMany({ orderBy: { updatedAt: "desc" } });
    res.json(rows.map(toStoreProduct));
  } catch (err) {
    sendError(res, err);
  }
});

router.post("/admin/products", requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const b = req.body || {};
    if (!b.name) throw new HttpError(400, "name is required");
    const hasCollectionIds = "collectionIds" in b;
    const collectionIds = hasCollectionIds && Array.isArray(b.collectionIds) ? b.collectionIds : null;
    if (!collectionIds || collectionIds.length === 0) {
      throw new HttpError(400, "حداقل یک مجموعه برای هر محصول الزامی است");
    }

    const row = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          name: b.name,
          slug: b.slug || String(b.name || "").replace(/\s+/g, "-").toLowerCase(),
          description: b.description || null,
          image: b.image || null,
          gallery: b.gallery ? JSON.stringify(b.gallery) : null,
          categoryId: b.categoryId || null,
          curtainCategoryId: b.curtainCategoryId || null,
          visible: b.visible !== false,
          ribbon: b.ribbon || null,
          sortOrder: Number(b.sortOrder) || 0,
        },
      });

      await validateCollectionsExist(tx, collectionIds);
      await writeProductCollectionRelations(tx, created.id, collectionIds);

      return created;
    });

    // Sync MediaUsage for product image/gallery fields
    try {
      await syncMediaUsage("Product", row.id, {
        image: b.image ? [String(b.image)] : [],
        gallery: Array.isArray(b.gallery)
          ? (b.gallery as unknown[]).filter((v): v is string => typeof v === "string" && v.trim() !== "")
          : [],
      });
    } catch {
      /* sync failures must not fail product creation */
    }

    const ids = hasCollectionIds ? collectionIds! : await getProductCollectionIds(row.id);
    res.status(201).json({ ...toStoreProduct(row), collectionIds: ids });
  } catch (err) {
    sendError(res, err);
  }
});

router.put("/admin/products/:id", requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const b = req.body || {};
    const hasCollectionIds = "collectionIds" in b;
    const collectionIds = hasCollectionIds && Array.isArray(b.collectionIds) ? b.collectionIds : null;
    if (hasCollectionIds && (!collectionIds || collectionIds.length === 0)) {
      throw new HttpError(400, "حداقل یک مجموعه برای هر محصول الزامی است");
    }
    const data: Prisma.ProductUncheckedUpdateInput = {};
    for (const k of ["name", "slug", "description", "image", "categoryId", "curtainCategoryId", "ribbon"] as const) {
      if (b[k] !== undefined) data[k] = b[k];
    }
    if (b.visible !== undefined) data.visible = !!b.visible;
    if (b.gallery !== undefined) {
      data.gallery = Array.isArray(b.gallery) ? JSON.stringify(b.gallery) : null;
    }
    if (b.sortOrder !== undefined) data.sortOrder = Number(b.sortOrder);

    const row = await prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({ where: { id: routeParam(req, "id") }, data });

      // Only touch collection relations when the caller explicitly sent collectionIds
      if (hasCollectionIds) {
        if (collectionIds!.length > 0) {
          await validateCollectionsExist(tx, collectionIds!);
        }
        await writeProductCollectionRelations(tx, updated.id, collectionIds!);
      }
      // If collectionIds was not in the body, preserve existing assignments (no-op)

      return updated;
    });

    // Sync MediaUsage for product image/gallery fields
    try {
      await syncMediaUsage("Product", row.id, {
        image: b.image ? [String(b.image)] : [],
        gallery: Array.isArray(b.gallery)
          ? (b.gallery as unknown[]).filter((v): v is string => typeof v === "string" && v.trim() !== "")
          : [],
      });
    } catch {
      /* sync failures must not fail product update */
    }

    const ids = hasCollectionIds ? collectionIds! : await getProductCollectionIds(row.id);
    res.json({ ...toStoreProduct(row), collectionIds: ids });
  } catch (err) {
    sendError(res, err);
  }
});

router.delete("/admin/products/:id", requireAdmin, async (req: AuthedRequest, res) => {
  try {
    // Clean up MediaUsage rows referencing this product
    try {
      await prisma.mediaUsage.deleteMany({
        where: { entityType: "Product", entityId: routeParam(req, "id") },
      });
    } catch {
      /* sync cleanup failures must not fail product deletion */
    }
    await prisma.product.delete({ where: { id: routeParam(req, "id") } });
    res.json({ id: routeParam(req, "id") });
  } catch (err) {
    sendError(res, err);
  }
});

// Admin: Get related projects for a product
router.get("/admin/products/:id/related-projects", requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const productId = routeParam(req, "id");
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        relatedProjects: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            title: true,
            coverImage: true,
            categorySlug: true,
            subcategory: true,
          },
        },
      },
    });
    if (!product) throw new HttpError(404, "Product not found");
    res.json({ projects: product.relatedProjects });
  } catch (err) {
    sendError(res, err);
  }
});

// Admin: Add related project to product
router.post("/admin/products/:id/related-projects", requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const productId = routeParam(req, "id");
    const { projectId } = req.body;
    if (!projectId) throw new HttpError(400, "projectId is required");

    const product = await prisma.product.update({
      where: { id: productId },
      data: {
        relatedProjects: {
          connect: { id: projectId },
        },
      },
      include: { relatedProjects: true },
    });
    res.json({ projects: product.relatedProjects });
  } catch (err) {
    sendError(res, err);
  }
});

// Admin: Remove related project from product
router.delete("/admin/products/:id/related-projects/:projectId", requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const productId = routeParam(req, "id");
    const projectId = routeParam(req, "projectId");
    const product = await prisma.product.update({
      where: { id: productId },
      data: {
        relatedProjects: {
          disconnect: { id: projectId },
        },
      },
      include: { relatedProjects: true },
    });
    res.json({ projects: product.relatedProjects });
  } catch (err) {
    sendError(res, err);
  }
});

router.post("/admin/categories", requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const b = req.body || {};
    if (!b.name) throw new HttpError(400, "name is required");
    const row = await prisma.shopCategory.create({
      data: {
        name: b.name,
        slug: b.slug || String(b.name || "").replace(/\s+/g, "-").toLowerCase(),
        description: b.description || null,
        image: b.image || null,
        visible: b.visible !== false,
        order: Number(b.order) || 0,
      },
    });

    // Sync MediaUsage for shop category image field
    try {
      await syncMediaUsage("ShopCategory", row.id, {
        image: b.image ? [String(b.image)] : [],
      });
    } catch {
      /* sync failures must not fail category creation */
    }

    res.status(201).json(toStoreCategory(row));
  } catch (err) {
    sendError(res, err);
  }
});

router.get("/products/:id/related-projects", async (req, res) => {
  try {
    const productId = routeParam(req, "id");
    const limit = Math.min(Number(req.query.limit) || 6, 20);

    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        relatedProjects: {
          take: limit,
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            title: true,
            coverImage: true,
            categorySlug: true,
            subcategory: true,
          },
        },
      },
    });

    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    const projects = product.relatedProjects.map((p) => ({
      id: p.id,
      title: p.title,
      cover_image: p.coverImage,
      category_slug: p.categorySlug,
      subcategory: p.subcategory,
    }));

    res.json({ projects });
  } catch (err) {
    sendError(res, err);
  }
});

// Admin: Get collections for a product
router.get("/admin/products/:id/collections", requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const productId = routeParam(req, "id");
    const relations = await prisma.collectionProduct.findMany({
      where: { productId },
      include: { collection: true },
      orderBy: { createdAt: "desc" },
    });
    res.json({ collections: relations.map((r) => r.collection) });
  } catch (err) {
    sendError(res, err);
  }
});

// Admin: Add collection to product
router.post("/admin/products/:id/collections", requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const productId = routeParam(req, "id");
    const { collectionId } = req.body;
    if (!collectionId) throw new HttpError(400, "collectionId is required");

    await prisma.collectionProduct.create({
      data: { collectionId, productId },
    });

    const relations = await prisma.collectionProduct.findMany({
      where: { productId },
      include: { collection: true },
      orderBy: { createdAt: "desc" },
    });
    res.json({ collections: relations.map((r) => r.collection) });
  } catch (err) {
    sendError(res, err);
  }
});

// Admin: Remove collection from product
router.delete("/admin/products/:id/collections/:collectionId", requireAdmin, async (req: AuthedRequest, res) => {
  try {
    const productId = routeParam(req, "id");
    const collectionId = routeParam(req, "collectionId");
    await prisma.collectionProduct.delete({ where: { collectionId_productId: { collectionId, productId } } });
    const relations = await prisma.collectionProduct.findMany({
      where: { productId },
      include: { collection: true },
      orderBy: { createdAt: "desc" },
    });
    res.json({ collections: relations.map((r) => r.collection) });
  } catch (err) {
    sendError(res, err);
  }
});

export default router;
