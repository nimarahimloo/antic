/**
 * Dynamic design tokens for Antic Curtain.
 *
 * Defaults mirror the Swiss Minimalism tokens defined in src/app/globals.css.
 * Admin overrides are stored in SiteSetting.designTokens (JSON) and applied as
 * CSS custom properties on <html> for live theming without redeploys.
 */

export interface DesignTokens {
  "--background"?: string;
  "--foreground"?: string;
  "--card"?: string;
  "--card-foreground"?: string;
  "--popover"?: string;
  "--popover-foreground"?: string;
  "--primary"?: string;
  "--primary-foreground"?: string;
  "--secondary"?: string;
  "--secondary-foreground"?: string;
  "--muted"?: string;
  "--muted-foreground"?: string;
  "--accent"?: string;
  "--accent-foreground"?: string;
  "--destructive"?: string;
  "--destructive-foreground"?: string;
  "--border"?: string;
  "--input"?: string;
  "--ring"?: string;
  "--radius"?: string;
}

/** Default OLED Dark + Original Brand Gold tokens (HSL values without the `hsl()` wrapper). */
export const DEFAULT_TOKENS: DesignTokens = {
  "--background": "0 0% 0%",
  "--foreground": "38 36% 96%",
  "--card": "0 0% 8.6%",
  "--card-foreground": "38 36% 96%",
  "--popover": "0 0% 6%",
  "--popover-foreground": "38 36% 96%",
  "--primary": "46 67% 47%",
  "--primary-foreground": "0 0% 4.3%",
  "--secondary": "0 0% 16.5%",
  "--secondary-foreground": "38 36% 96%",
  "--muted": "0 0% 8.6%",
  "--muted-foreground": "38 18% 72%",
  "--accent": "47 78% 59%",
  "--accent-foreground": "0 0% 4.3%",
  "--destructive": "0 62.8% 30.6%",
  "--destructive-foreground": "38 36% 96%",
  "--border": "0 0% 16.5%",
  "--input": "0 0% 16.5%",
  "--ring": "46 67% 47%",
  "--radius": "0.75rem",
};

/** Token label pairs for the admin color-picker UI, grouped for readability. */
export const TOKEN_GROUPS: Array<{
  label: string;
  tokens: Array<{ key: keyof DesignTokens; label: string }>;
}> = [
  {
    label: "رنگ‌های اصلی",
    tokens: [
      { key: "--background", label: "پس‌زمینه" },
      { key: "--foreground", label: "متن اصلی" },
      { key: "--card", label: "بک‌گراند کارت" },
      { key: "--card-foreground", label: "متن کارت" },
    ],
  },
  {
    label: "رنگ‌های پرامتیاز",
    tokens: [
      { key: "--primary", label: "Pri­mary (دکمه‌ها، لینک‌ها)" },
      { key: "--primary-foreground", label: "متن روی رنگ اصلی" },
      { key: "--accent", label: "Accent (CTA، انتخاب)" },
      { key: "--accent-foreground", label: "متن روی رنگ انگیزه" },
    ],
  },
  {
    label: "پوشک و مرزبندی",
    tokens: [
      { key: "--secondary", label: "ثانویه" },
      { key: "--secondary-foreground", label: "متن ثانویه" },
      { key: "--muted", label: "پوشک-muted" },
      { key: "--muted-foreground", label: "متن-muted" },
      { key: "--border", label: "مرزبندی" },
      { key: "--input", label: "لبه ورودی" },
      { key: "--ring", label: "حلقه pass-cusor (فوکوس)" },
    ],
  },
  {
    label: "خطا و صفت",
    tokens: [
      { key: "--destructive", label: "حذف / خطا" },
      { key: "--destructive-foreground", label: "متن روی حذف" },
    ],
  },
  {
    label: "شکل",
    tokens: [{ key: "--radius", label: "حاشیه مسطح (radius)" }],
  },
];

/** Merge stored overrides over defaults, keeping keys in camelCase→kebab form. */
export function resolveTokens(stored: Record<string, string> | null | undefined): DesignTokens {
  const tokens: DesignTokens = { ...DEFAULT_TOKENS };
  if (stored && typeof stored === "object") {
    for (const [k, v] of Object.entries(stored)) {
      if (k in DEFAULT_TOKENS && typeof v === "string" && v.trim()) {
        tokens[k as keyof DesignTokens] = v.trim();
      }
    }
  }
  return tokens;
}

/** Apply tokens as CSS custom properties on the root element. */
export function applyTokens(tokens: DesignTokens): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  for (const [key, value] of Object.entries(tokens)) {
    root.style.setProperty(key, value);
  }
}

/** Read the raw HSL value for a token from computed styles. */
export function getToken(key: keyof DesignTokens): string {
  if (typeof document === "undefined") return DEFAULT_TOKENS[key] ?? "";
  const computed = getComputedStyle(document.documentElement)
    .getPropertyValue(key)
    .trim();
  return (computed || DEFAULT_TOKENS[key]) ?? "";
}

/** Dispatch a cross-tab event so all open tabs re-apply tokens after a save. */
export function publishTokensChanged(tokens: Record<string, string>): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("antic:theme-tokens:changed", { detail: tokens }));
}
