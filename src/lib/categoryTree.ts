/**
 * سلسله‌مراتب دسته: مادر در جدول CurtainCategory،
 * زیردسته فقط داخل فیلد JSON subcategories مادر — نه ردیف جدا.
 */

interface Category {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  description: string;
  order: number;
  mechanism?: string | null;
  subcategories: Array<{ name: string; slug: string }> | string;
  inCatalog: boolean;
  in_catalog: boolean;
}

const SPACE_ONLY = new Set([
  "living-room",
  "bedroom",
  "hotel",
  "villa",
  "living",
  "guest-room",
  "lobby",
  "hall",
  "terrace",
  "master",
  "kids",
  "classic",
  "modern",
  "neo-classic",
  "meeting",
  "manager",
]);

/** اسلاگ‌های ترکیبی/تکراری که نباید به‌عنوان دسته مادر باشند */
const JUNK_ROOTS = new Set([
  "shade-zebra",
  "pleated-roman",
  "track-panel",
  "shade-blackout",
  "shade-screen",
  "double-shade",
  "mini-shade",
  "shade-roman",
  "pleated-manual",
  "pleated-chain",
  "pleated-touch",
  "pleated-day-night",
  "pleated-mesh",
  "wooden-blind",
  "metal-blind",
  "printed-hazan",
  "zebra-printed",
]);

export function parseSubs(raw: Category["subcategories"]): Array<{ name: string; slug: string }> {
  let subs = raw;
  if (typeof subs === "string") {
    try {
      subs = JSON.parse(subs);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(subs)) return [];
  return subs
    .map((s) => {
      if (typeof s === "string") return { name: s, slug: s };
      return {
        name: s.name || s.slug || "",
        slug: String(s.slug || s.name || "").trim(),
      };
    })
    .filter((s) => s.slug);
}

export function collectSubSlugs(categories: Category[]): Set<string> {
  const set = new Set<string>();
  for (const c of categories || []) {
    for (const s of parseSubs(c.subcategories)) {
      set.add(String(s.slug).toLowerCase());
    }
  }
  return set;
}

export function getRootCategories(
  categories: Category[],
  { includeSpace = true } = {}
): Category[] {
  const subSlugs = collectSubSlugs(categories);
  return (Array.isArray(categories) ? categories : [])
    .filter((c) => {
      const slug = String(c.slug || "")
        .toLowerCase()
        .trim();
      if (!slug) return false;
      if (JUNK_ROOTS.has(slug)) return false;
      if (subSlugs.has(slug)) return false;
      if (!includeSpace && SPACE_ONLY.has(slug)) return false;
      return true;
    })
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
}

export function getSubOptionsForParent(
  categories: Category[],
  parentSlug: string
): Array<{ value: string; label: string }> {
  if (!parentSlug) return [];
  const parent = (categories || []).find(
    (c) => String(c.slug).toLowerCase() === String(parentSlug).toLowerCase()
  );
  if (!parent) return [];
  return parseSubs(parent.subcategories).map((s) => ({
    value: s.slug,
    label: s.name,
  }));
}

export function rootSelectOptions(
  categories: Category[],
  opts: { includeSpace?: boolean } = {}
): Array<{ value: string; label: string }> {
  return getRootCategories(categories, opts).map((c) => ({
    value: c.slug,
    label: c.name,
  }));
}

/** همهٔ دسته‌ها بدون فیلتر — برای سلکت ادمین */
export function allCategorySelectOptions(categories: Category[]): Array<{ value: string; label: string }> {
  return (Array.isArray(categories) ? categories : [])
    .filter((c) => c && c.slug)
    .slice()
    .sort(
      (a, b) =>
        (Number(a.order) || 0) - (Number(b.order) || 0) ||
        String(a.name || "").localeCompare(String(b.name || ""), "fa")
    )
    .map((c) => ({ value: c.slug, label: c.name || c.slug }));
}

/** سازوکار نصب از مقادیر جدول دسته + کلیدهای استاندارد */
export function mechanismSelectOptions(
  categories: Category[],
  labels: Record<string, string> = {}
): Array<{ value: string; label: string }> {
  const fromDb = new Map<string, string>();
  for (const c of categories || []) {
    const m = (c.mechanism || "").trim();
    if (m && !fromDb.has(m)) fromDb.set(m, labels[m] || c.name || m);
  }
  for (const [k, lab] of Object.entries(labels || {})) {
    if (k && !fromDb.has(k)) fromDb.set(k, lab || k);
  }
  return Array.from(fromDb.entries()).map(([value, label]) => ({ value, label }));
}
