"use client";

import { useCallback, useEffect, useState } from "react";
import { getProductBySlug, type Product } from "@/rest/store-catalog";

export type DetailProduct = Product & {
  id: string;
  name: string;
  plainDescription?: string;
  categoryName?: string;
};

type ProductLoadResult = {
  slug: string;
  reloadKey: number;
  initialProduct: DetailProduct | null | undefined;
  product: DetailProduct | null;
  notFound: boolean;
  error: string | null;
};

export function useProductDetail(slug: string, initialProduct?: DetailProduct | null) {
  const [loadResult, setLoadResult] = useState<ProductLoadResult | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (initialProduct) return;
    let cancelled = false;
    getProductBySlug(slug).then((result) => {
      if (cancelled) return;
      setLoadResult({
        slug,
        reloadKey,
        initialProduct,
        product: result ? (result as DetailProduct) : null,
        notFound: !result,
        error: null,
      });
    }).catch((reason: unknown) => {
      if (cancelled) return;
      setLoadResult({
        slug,
        reloadKey,
        initialProduct,
        product: null,
        notFound: false,
        error: reason instanceof Error ? reason.message : "بارگذاری محصول انجام نشد.",
      });
    });
    return () => { cancelled = true; };
  }, [slug, initialProduct, reloadKey]);

  const currentResult = loadResult?.slug === slug
    && loadResult.reloadKey === reloadKey
    && loadResult.initialProduct === initialProduct
    ? loadResult
    : null;
  const product = initialProduct ?? currentResult?.product ?? null;
  const notFound = currentResult?.notFound ?? false;
  const error = currentResult?.error ?? null;

  const retry = useCallback(() => setReloadKey((value) => value + 1), []);
  return { product, notFound, error, retry };
}
