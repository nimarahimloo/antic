"use client";

import { useCallback, useEffect, useState } from "react";
import { getProductBySlug, type Product } from "@/rest/store-catalog";

export type DetailProduct = Product & {
  id: string;
  name: string;
  plainDescription?: string;
  categoryName?: string;
};

export function useProductDetail(slug: string, initialProduct?: DetailProduct | null) {
  const [product, setProduct] = useState<DetailProduct | null>(initialProduct ?? null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (initialProduct) return;
    let cancelled = false;
    setNotFound(false);
    setError(null);
    getProductBySlug(slug).then((result) => {
      if (cancelled) return;
      if (!result) { setProduct(null); setNotFound(true); return; }
      setProduct(result as DetailProduct);
    }).catch((reason: unknown) => {
      if (!cancelled) setError(reason instanceof Error ? reason.message : "بارگذاری محصول انجام نشد.");
    });
    return () => { cancelled = true; };
  }, [slug, initialProduct, reloadKey]);

  const retry = useCallback(() => setReloadKey((value) => value + 1), []);
  return { product, notFound, error, retry };
}