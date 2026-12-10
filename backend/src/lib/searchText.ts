/**
 * Shared text handling for the public site search.
 *
 * The SQL side has an equivalent `antic_search_norm(text)` function defined in
 * the search-index migration. Keep both normalizers in sync: search terms and
 * stored search text must be normalized the same way, otherwise the trigram
 * indexes cannot be used and Persian variants stop matching.
 */

export const SEARCH_SYNONYMS: Record<string, string[]> = {
  آشپزخانه: ["آشپزخانه", "آشپز", "kitchen", "کابینت", "اوپن"],
  پذیرایی: ["پذیرایی", "نشیمن", "سالن", "living", "هال"],
  اتاق: ["اتاق", "خواب", "bedroom", "مستر"],
  اداری: ["اداری", "دفتر", "office", "شرکت", "workplace"],
  ویلایی: ["ویلا", "villa", "ویلایی", "سوییت"],
  ویلا: ["ویلا", "villa", "ویلایی", "سوییت"],
  هتل: ["هتل", "hotel", "اقامتگاه"],
  رستوران: ["رستوران", "کافه", "restaurant", "cafe"],
  زبرا: ["زبرا", "zebra"],
  شید: ["شید", "shade", "رولت"],
  رومن: ["رومن", "roman"],
  پلیسه: ["پلیسه", "pleated", "pleat"],
  مخمل: ["مخمل", "velvet"],
  حریر: ["حریر", "توری", "sheer", "voile"],
  کتان: ["کتان", "linen"],
  ابریشم: ["ابریشم", "silk"],
  بلک‌اوت: ["بلک‌اوت", "blackout", "ضخیم"],
  نمونه: ["نمونه", "پروژه", "اجرا", "portfolio", "project"],
  پروژه: ["پروژه", "نمونه", "اجرا", "project"],
  کاتالوگ: ["کاتالوگ", "catalog"],
  فروشگاه: ["فروشگاه", "shop", "محصول"],
  اکسسوری: ["اکسسوری", "accessory", "لوازم"],
  مجموعه: ["مجموعه", "کالکشن", "collection"],
  مدرن: ["مدرن", "modern"],
  کلاسیک: ["کلاسیک", "classic"],
  مینیمال: ["مینیمال", "minimal", "ساده"],
};

const STOP_WORDS = new Set([
  "از", "به", "در", "با", "برای", "که", "و", "یا", "را", "یک", "های", "ها", "شده",
  "این", "آن", "هم", "تا", "بر", "است", "بود", "شد", "می", "نمی",
  "the", "a", "an", "of", "for", "and", "or", "to", "in", "on", "with",
]);

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Lowercase, unify Persian/Arabic characters, strip joiners, convert digits. */
export function normalizeSearchText(input: unknown): string {
  return String(input ?? "")
    .toLowerCase()
    .replace(/[يىئ]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[ۀة]/g, "ه")
    .replace(/[أإآ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(/[\u200c\u200d\u200e\u200f\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[^\p{L}\p{N}\s\-_.]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Matches the SQL function's token split; stop words are removed. */
export function tokenizeSearchQuery(input: unknown): string[] {
  const normalized = normalizeSearchText(input);
  if (!normalized) return [];

  const tokens = normalized
    .split(/[\s،,.\-–—_/|:;+()[\]{}«»"'!?؟]+/u)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));

  if (tokens.length) return Array.from(new Set(tokens));
  // Single unspaced terms (e.g. codes like "A-101") survive as one token;
  // multi-word queries made only of stop words have nothing to search for.
  return normalized.length >= 2 && !normalized.includes(" ") ? [normalized] : [];
}

/** Token plus Persian/English synonyms, normalized and de-duplicated. */
export function expandSearchToken(token: string, limit = 8): string[] {
  const normalized = normalizeSearchText(token);
  if (normalized.length < 2) return [];

  const variants = new Set<string>([normalized]);
  for (const [key, values] of Object.entries(SEARCH_SYNONYMS)) {
    const matches =
      normalized === key ||
      values.some((value) => normalizeSearchText(value) === normalized) ||
      (normalized.length >= 3 && (normalized.includes(key) || key.includes(normalized)));
    if (!matches) continue;
    variants.add(normalizeSearchText(key));
    for (const value of values) variants.add(normalizeSearchText(value));
  }

  return [...variants].filter((variant) => variant.length >= 2).slice(0, limit);
}

/** All variant groups for a query, one group per meaningful token. */
export function buildSearchTokenGroups(query: string): string[][] {
  const tokens = tokenizeSearchQuery(query);
  return tokens.map((token) => expandSearchToken(token)).filter((group) => group.length > 0);
}

export interface StaticSearchEntry {
  id: string;
  title: string;
  description: string;
  href: string;
  keywords: string;
}

/**
 * Score a static page against the same token groups used for database rows.
 * Returns 0 when any token group is missing (precision first).
 */
export function scoreStaticSearchEntry(
  entry: StaticSearchEntry,
  query: string,
  tokenGroups: string[][],
): number {
  if (!tokenGroups.length) return 0;
  const haystack = normalizeSearchText(
    `${entry.title} ${entry.description} ${entry.keywords}`,
  );
  const title = normalizeSearchText(entry.title);
  const full = normalizeSearchText(query);

  for (const group of tokenGroups) {
    if (!group.some((variant) => haystack.includes(variant))) return 0;
  }

  let score = 8;
  if (title === full) score += 120;
  else if (title.startsWith(full)) score += 80;
  else if (title.includes(full)) score += 60;
  else if (haystack.includes(full)) score += 25;

  for (const group of tokenGroups) {
    if (group.some((variant) => title.includes(variant))) score += 10;
  }

  return score;
}

export const STATIC_SEARCH_PAGES: StaticSearchEntry[] = [
  {
    id: "page-catalog",
    title: "کاتالوگ پرده",
    description: "مدل‌ها و دسته‌بندی‌های پرده",
    href: "/catalog",
    keywords: "کاتالوگ مدل پرده curtain catalog",
  },
  {
    id: "page-projects",
    title: "نمونه‌های اجرا",
    description: "پروژه‌های اجراشده در فضاهای واقعی",
    href: "/projects",
    keywords: "نمونه اجرا پروژه نصب portfolio project",
  },
  {
    id: "page-shop",
    title: "فروشگاه لوازم جانبی",
    description: "ریل، قلاب، بند و اکسسوری پرده",
    href: "/shop",
    keywords: "فروشگاه اکسسوری محصولات shop accessory",
  },
  {
    id: "page-collections",
    title: "مجموعه‌ها",
    description: "کالکشن‌های منتخب پرده و پارچه",
    href: "/collections",
    keywords: "مجموعه کالکشن collection",
  },
  {
    id: "page-connect",
    title: "طراحی آنلاین پرده",
    description: "اتاق را با پرده دلخواهتان ببینید",
    href: "/connect",
    keywords: "طراحی آنلاین پنجره مجازی اتاق دکوراسیون virtual window",
  },
  {
    id: "page-about",
    title: "درباره ما",
    description: "داستان و تیم پرده آنتیک",
    href: "/about",
    keywords: "درباره ما شرکت آنتیک",
  },
  {
    id: "page-contact",
    title: "تماس و مشاوره",
    description: "راه‌های ارتباط با پرده آنتیک",
    href: "/contact",
    keywords: "تماس مشاوره سفارش تلفن",
  },
  {
    id: "page-home",
    title: "صفحه اصلی",
    description: "پرده آنتیک",
    href: "/",
    keywords: "خانه صفحه اصلی main home",
  },
];
