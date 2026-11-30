import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

type CatDef = {
  name: string;
  slug: string;
  order: number;
  parentSlug?: string | null;
  description?: string;
  subs?: { name: string; slug: string }[];
};

const SLUG_MECHANISM: Record<string, string> = {
  shade: "shade",
  roman: "roman",
  pleated: "pleated-manual",
  "turk-panel": "panel",
  roller: "roller",
  cubism: "drape",
  printed: "drape",
  aurora: "wave",
  zebra: "zebra",
  silk: "drape",
  velvet: "drape",
  cotton: "drape",
  sheer: "drape",
  kitchen: "roman",
  office: "zebra",
};

const CURTAIN_ROOTS: CatDef[] = [
  { name: "شید", slug: "shade", order: 1 },
  { name: "رومن", slug: "roman", order: 2 },
  { name: "پلیسه", slug: "pleated", order: 3 },
  { name: "ترک پنل", slug: "turk-panel", order: 4 },
  { name: "پرده کرکره‌ای", slug: "roller", order: 5 },
  { name: "پرده کوبیسم", slug: "cubism", order: 6 },
  { name: "پرده چاپی", slug: "printed", order: 7 },
  { name: "پرده اورسی", slug: "aurora", order: 8 },
  { name: "پرده زبرا", slug: "zebra", order: 9 },
  { name: "حریر", slug: "silk", order: 10 },
  { name: "مخمل", slug: "velvet", order: 11 },
  { name: "کتان", slug: "cotton", order: 12 },
  { name: "تور", slug: "sheer", order: 13 },
  { name: "پرده آشپزخانه", slug: "kitchen", order: 14 },
  { name: "پرده اداری", slug: "office", order: 15 },
  { name: "پذیرایی", slug: "living-room", order: 20, description: "نمونه‌های اجرا در فضای پذیرایی و نشیمن" },
  { name: "اتاق خواب", slug: "bedroom", order: 21, description: "پرده‌های اتاق خواب و فضای خصوصی" },
  { name: "هتل و اقامتگاه", slug: "hotel", order: 22, description: "پروژه‌های هتل، سوئیت و اقامتگاه" },
  { name: "ویلا و حیاط", slug: "villa", order: 23, description: "اجرا در ویلا و فضاهای باز" },
];

const SHOP_ACCESSORY_CATS = [
  { name: "اکسسوری", slug: "accessories", order: 0 },
  { name: "فینیال", slug: "finial", order: 1 },
  { name: "حاشیه", slug: "border", order: 2 },
  { name: "میخ‌سر", slug: "nailhead", order: 3 },
  { name: "منگوله", slug: "tassel", order: 4 },
  { name: "ریشه / فرینج", slug: "fringe", order: 5 },
  { name: "بند نگهدارنده", slug: "tieback", order: 6 },
];

const SAMPLE_ACCESSORY_PRODUCTS = [
  {
    name: "فینیال دکوراتیو طلایی",
    slug: "decorative-finial",
    categorySlug: "finial",
    description: "سرمیله دکوراتیو طلایی برای پرده کلاسیک",
  },
  {
    name: "نوار حاشیه مخمل",
    slug: "decorative-border",
    categorySlug: "border",
    description: "نوار حاشیه مخملی برای لبه‌دوزی پرده",
  },
];
