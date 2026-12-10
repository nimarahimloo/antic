"use client";

import { useState, useEffect, useCallback } from "react";

/**
 * Saved accessory-store products (ShopCategory/Product domain).
 * Deliberately separate from useSavedCurtains: curtain models and shop
 * accessories must never share a favorites store (domain boundary).
 */
const STORAGE_KEY = "antic_saved_products";

interface SavedProduct {
  id: string;
  product_id: string;
  slug: string;
  code: string;
  name: string;
  color_code: string;
  image: string;
  saved_date: string;
}

export function useSavedProducts() {
  const [saved, setSaved] = useState<SavedProduct[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) (async () => {
        setSaved(JSON.parse(raw));
      })();
    } catch {
      /* ignore */
    }
  }, []);

  const persist = useCallback((items: SavedProduct[]) => {
    setSaved(items);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* ignore */
    }
  }, []);

  const isSaved = useCallback(
    (productId: string, colorCode = "") =>
      saved.some((s) => s.product_id === productId && s.color_code === (colorCode || "")),
    [saved],
  );

  const toggleSave = useCallback(
    (
      product: { id: string; slug?: string; code?: string; name: string; color_code?: string; image?: string },
      colorOverride?: string,
    ) => {
      const colorCode = colorOverride || product.color_code || "";
      const id = `${product.id}_${colorCode}`;
      const existing = saved.find((s) => s.id === id);
      if (existing) {
        persist(saved.filter((s) => s.id !== id));
      } else {
        persist([
          {
            id,
            product_id: product.id,
            slug: product.slug || "",
            code: product.code || "",
            name: product.name,
            color_code: colorCode,
            image: product.image || "",
            saved_date: new Date().toISOString(),
          },
          ...saved,
        ]);
      }
    },
    [saved, persist],
  );

  const remove = useCallback(
    (id: string) => {
      persist(saved.filter((s) => s.id !== id));
    },
    [saved, persist],
  );

  const clear = useCallback(() => persist([]), [persist]);

  return { saved, isSaved, toggleSave, remove, clear };
}
