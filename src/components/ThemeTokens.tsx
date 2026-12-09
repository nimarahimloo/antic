"use client";

import { useEffect } from "react";
import { request } from "@/api/core";
import { applyTokens, resolveTokens, DEFAULT_TOKENS } from "@/lib/theme-tokens";

interface SiteSettingRow {
  id: string;
  key: string;
  design_tokens?: Record<string, string>;
  designTokens?: Record<string, string>;
}

const THEME_STORAGE_EVENT = "antic:theme-tokens:changed";

/** Client component: fetches saved design tokens and applies them as CSS variables on <html>. */
export function ThemeTokens() {
  useEffect(() => {
    (async () => {
      try {
        const params = new URLSearchParams({ sort_by: "-updated_date", limit: "10" });
        const response = await request<unknown>(`/entities/SiteSetting?${params}`);
        const rows: SiteSettingRow[] | null = Array.isArray(response)
          ? (response as SiteSettingRow[])
          : response &&
              typeof response === "object" &&
              "items" in response &&
              Array.isArray((response as { items: unknown[] }).items)
            ? (response as { items: SiteSettingRow[] }).items
            : null;

        const main = rows?.find((r) => r.key === "main" || !r.key) || rows?.[0] || null;
        const stored = main
          ? (main.designTokens || main.design_tokens || null)
          : null;
        applyTokens(resolveTokens(stored));
      } catch {
        // Silently fall back to defaults if backend is unavailable during build/SSR.
        applyTokens(DEFAULT_TOKENS);
      }
    })();
  }, []);

  // Cross-tab sync: when another tab saves tokens, re-apply here.
  useEffect(() => {
    const onChange = (event: Event) => {
      const ce = event as CustomEvent<Record<string, string>>;
      applyTokens(resolveTokens(ce.detail));
    };
    window.addEventListener(THEME_STORAGE_EVENT, onChange);
    return () => window.removeEventListener(THEME_STORAGE_EVENT, onChange);
  }, []);

  return null;
}
