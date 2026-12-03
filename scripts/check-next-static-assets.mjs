#!/usr/bin/env node

import process from "node:process";

const DEFAULT_ROUTES = ["/", "/login"];
const ASSET_PATTERN = /(?:https?:\/\/[^\s"'<>\\]+)?\/_next\/static\/[^\s"'<>\\]+/g;

export function extractNextStaticAssetUrls(html, baseUrl) {
  const urls = new Set();
  const normalizedHtml = html.replaceAll("\\/", "/").replaceAll("&amp;", "&");
  for (const match of normalizedHtml.matchAll(ASSET_PATTERN)) {
    const candidate = match[0].replace(/[),.;]+$/, "");
    const url = new URL(candidate, baseUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error(`Unsupported protocol for Next.js asset: ${url.href}`);
    }
    urls.add(url.href);
  }
  return [...urls];
}

async function fetchWithTimeout(url, options = {}) {
  return fetch(url, { ...options, signal: AbortSignal.timeout(15_000), cache: "no-store" });
}

async function mapWithConcurrency(items, concurrency, callback) {
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      await callback(items[index]);
    }
  });
  await Promise.all(workers);
}

export async function checkNextStaticAssets(baseUrl, routes = DEFAULT_ROUTES) {
  const origin = new URL(baseUrl);
  if (origin.protocol !== "http:" && origin.protocol !== "https:") {
    throw new Error(`Base URL must use HTTP or HTTPS: ${baseUrl}`);
  }

  const assets = new Set();
  for (const route of routes) {
    const pageUrl = new URL(route, origin);
    const pageResponse = await fetchWithTimeout(pageUrl);
    if (!pageResponse.ok) {
      await pageResponse.arrayBuffer();
      throw new Error(`Page ${pageUrl.href} returned HTTP ${pageResponse.status}`);
    }

    const html = await pageResponse.text();
    const pageAssets = extractNextStaticAssetUrls(html, pageUrl.href);
    if (pageAssets.length === 0) {
      throw new Error(`Page ${pageUrl.href} did not reference any /_next/static assets`);
    }
    for (const asset of pageAssets) assets.add(asset);
  }

  const failures = [];
  await mapWithConcurrency([...assets], 6, async (assetUrl) => {
    try {
      const response = await fetchWithTimeout(assetUrl);
      await response.arrayBuffer();
      if (!response.ok) failures.push(`${assetUrl} returned HTTP ${response.status}`);
    } catch (error) {
      failures.push(`${assetUrl} failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  });

  if (failures.length > 0) {
    throw new Error(`Next.js static asset check failed:\n${failures.map((failure) => `- ${failure}`).join("\n")}`);
  }

  return { pageCount: routes.length, assetCount: assets.size };
}

async function main() {
  const [, , baseUrl, ...routes] = process.argv;
  if (!baseUrl) {
    console.error("Usage: node scripts/check-next-static-assets.mjs <base-url> [route ...]");
    process.exitCode = 2;
    return;
  }

  const checkedRoutes = routes.length > 0 ? routes : DEFAULT_ROUTES;
  try {
    const result = await checkNextStaticAssets(baseUrl, checkedRoutes);
    console.log(`Verified ${result.assetCount} Next.js static asset(s) across ${result.pageCount} page(s) at ${baseUrl}.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

if (process.argv[1] && new URL(`file://${process.argv[1]}`).href === import.meta.url) {
  await main();
}
