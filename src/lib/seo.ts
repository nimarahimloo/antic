import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";
import { SITE_URL } from "@/lib/siteContact";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || SITE_URL;

type PageSeo = {
  title: string;
  description: string;
  path?: string;
  image?: string;
  noIndex?: boolean;
};

/**
 * Unified metadata for App Router pages — consistent brand voice + Open Graph.
 */
export function pageMetadata({
  title,
  description,
  path = "/",
  image = "/og-image.jpg",
  noIndex = false,
}: PageSeo): Metadata {
  const url = new URL(path, siteUrl).toString();
  const fullTitle = title.includes(BRAND.nameFa) ? title : `${title} | ${BRAND.nameFa}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "fa_IR",
      url,
      siteName: BRAND.nameFa,
      title: fullTitle,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: BRAND.nameFa }],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [image],
    },
    robots: noIndex ? { index: false, follow: false } : { index: true, follow: true },
  };
}
