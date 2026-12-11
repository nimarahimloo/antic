/**
 * Idempotent demo-content seeder for local / staging environments.
 *
 * Usage:
 *   cd backend && bun prisma/seed-demo.ts
 *
 * It never deletes existing records and only fills missing media fields on
 * categories. Safe to run repeatedly. Do not run against production data you
 * care about: it writes showcase projects, collections, products and hero
 * slides that are meant for demos.
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const IMG = {
  accessoriesGold: "/images/migrated/0446284ac_generated_image.png",
  livingBamboo: "/images/migrated/16a76f542_generated_ec73a1e0.jpg",
  livingFloral: "/images/migrated/1ca0577bc_generated_image.png",
  rollerWindow: "/images/migrated/1ceb84025_generated_image.png",
  livingCity: "/images/migrated/2be489b62_generated_image.png",
  greenVelvet: "/images/migrated/4c8e23e61_generated_image.png",
  libraryDrape: "/images/migrated/54703cd90_generated_image.png",
  goldFabric: "/images/migrated/54eb13e59_generated_65d4aa25.jpg",
  bedroomGreen: "/images/migrated/58350d5ba_generated_image.png",
  sheerWindow: "/images/migrated/5e52b786a_generated_image.png",
  sheerLight: "/images/migrated/612f3961a_generated_image.png",
  livingShades: "/images/migrated/6414c7e99_generated_d7c22136.jpg",
  cityDrape: "/images/migrated/675321637_generated_image.png",
  diningChandelier: "/images/migrated/7480c6599_generated_image.png",
  darkSheer: "/images/migrated/74a24478c_generated_image.png",
  officeBlinds: "/images/migrated/7a46ed465_generated_51ab05dc.jpg",
  beigeDrape: "/images/migrated/882904d61_generated_image.png",
  accessoriesRing: "/images/migrated/8c6626aaa_generated_5c431a17.jpg",
  romanWindow: "/images/migrated/a47c8d6f2_generated_image.png",
  pleatedWindow: "/images/migrated/a585df441_generated_image.png",
  poolVilla: "/images/migrated/ab56b3eb8_generated_image.png",
  wovenTexture: "/images/migrated/b585b8cc6_generated_0defa845.jpg",
  officeCity: "/images/migrated/c6d00c248_generated_image.png",
  romanBlind: "/images/migrated/cf6b3783d_generated_image.png",
  drapeTexture: "/images/migrated/d38089208_generated_14b2bdde.jpg",
  grandLiving: "/images/migrated/d6f6d9ef9_generated_image.png",
  tieback: "/images/migrated/dc534e002_generated_image.png",
  kitchen: "/images/migrated/e29f4aed1_generated_image.png",
  furTexture: "/images/migrated/e47e7a9fe_generated_7545d3f6.jpg",
  zebraWindow: "/images/migrated/e69ba0d39_generated_image.png",
} as const;

type CategoryVisual = {
  slug: string;
  image: string;
  background: string;
  description: string;
};

const CATEGORY_VISUALS: CategoryVisual[] = [
  { slug: "shade", image: IMG.rollerWindow, background: IMG.cityDrape, description: "شید و بلک‌اوت؛ کنترل کامل نور با ظاهری مینیمال." },
  { slug: "roman", image: IMG.romanWindow, background: IMG.romanBlind, description: "پرده رومن با تاخوردگی‌های منظم و اجرای پارچه‌ای نرم." },
  { slug: "pleated", image: IMG.pleatedWindow, background: IMG.pleatedWindow, description: "پلیسه؛ هندسه‌ای دقیق برای نور و حریم خصوصی." },
  { slug: "turk-panel", image: IMG.darkSheer, background: IMG.officeCity, description: "ترک پنل؛ پنل‌های کشویی برای دهانه‌های بزرگ." },
  { slug: "roller", image: IMG.rollerWindow, background: IMG.officeBlinds, description: "پرده کرکره‌ای؛ ساده، کاربردی و مناسب فضای امروزی." },
  { slug: "cubism", image: IMG.officeCity, background: IMG.officeBlinds, description: "کوبیسم؛ ترکیب خط و بافت با نگاهی معمارانه." },
  { slug: "printed", image: IMG.livingFloral, background: IMG.libraryDrape, description: "پرده چاپی با نقش‌های اختصاصی و رنگ‌بندی سفارشی." },
  { slug: "aurora", image: IMG.sheerLight, background: IMG.sheerWindow, description: "اورسی؛ موجی از پارچه و نور در کنار پنجره." },
  { slug: "zebra", image: IMG.zebraWindow, background: IMG.zebraWindow, description: "زبرا؛ نوارهای روشن و تیره برای تنظیم دقیق نور." },
  { slug: "silk", image: IMG.sheerLight, background: IMG.goldFabric, description: "حریر با درخشش نرم؛ انتخاب فضاهای رسمی." },
  { slug: "velvet", image: IMG.greenVelvet, background: IMG.furTexture, description: "مخمل؛ عمق رنگ و حس سنگین و لوکس." },
  { slug: "cotton", image: IMG.beigeDrape, background: IMG.wovenTexture, description: "کتان با بافت طبیعی و مات برای خانه‌های روشن." },
  { slug: "sheer", image: IMG.sheerWindow, background: IMG.darkSheer, description: "تور؛ عبور نور و حفظ حریم لایه اول پنجره." },
  { slug: "kitchen", image: IMG.kitchen, background: IMG.kitchen, description: "پرده آشپزخانه با پارچه‌های مقاوم و قابل شست‌وشو." },
  { slug: "office", image: IMG.officeBlinds, background: IMG.officeCity, description: "پرده اداری؛ کنترل نور و تمرکز در محیط کار." },
  { slug: "living-room", image: IMG.livingCity, background: IMG.livingCity, description: "پذیرایی؛ جایی برای ترکیب نور، بافت و مهمان‌نوازی." },
  { slug: "bedroom", image: IMG.bedroomGreen, background: IMG.bedroomGreen, description: "اتاق خواب؛ آرامش، تاریکی و حریم خصوصی." },
  { slug: "hotel", image: IMG.diningChandelier, background: IMG.diningChandelier, description: "هتل و اقامتگاه؛ اجرای یکدست در مقیاس بزرگ." },
  { slug: "villa", image: IMG.poolVilla, background: IMG.poolVilla, description: "ویلا و حیاط؛ پرده‌های مقاوم برای فضای باز و نیمه‌باز." },
];

type ModelDef = {
  slug: string;
  prefix: string;
  names: string[];
  fabrics: string[];
  colors: string[];
  hexes: string[];
  materials: string[];
  textures: string[];
  images: string[];
};

const CATALOG_MODELS: ModelDef[] = [
  { slug: "shade", prefix: "SHD", names: ["شید بلک‌اوت آرکا", "شید اسکرین آسمان", "شید دوبل نوار"], fabrics: ["پلی‌استر فنی", "اسکرین", "پارچه دوبل"], colors: ["شامپاینی", "دودی", "سفید صدفی"], hexes: ["#cbb99a", "#5a5b5c", "#efe9df"], materials: ["پلی‌استر", "فایبرگلاس", "پارچه فنی"], textures: ["مات", "ریز بافت", "صاف"], images: [IMG.rollerWindow, IMG.cityDrape, IMG.officeCity] },
  { slug: "roman", prefix: "RMN", names: ["رومن کتان لینن", "رومن حریر مهتاب", "رومن نقش‌دار باغ"], fabrics: ["کتان", "حریر", "پارچه چاپی"], colors: ["کرم", "نقره‌ای", "سبز زیتونی"], hexes: ["#d9c9ae", "#b9bcc0", "#6e7458"], materials: ["کتان", "ابریشم مصنوعی", "پلی‌استر"], textures: ["بافت طبیعی", "درخشان", "نقش‌دار"], images: [IMG.romanWindow, IMG.romanBlind, IMG.livingShades] },
  { slug: "pleated", prefix: "PLT", names: ["پلیسه روز و شب", "پلیسه مش فاین", "پلیسه بلک‌اوت"], fabrics: ["پارچه فنی", "مش", "بلک‌اوت"], colors: ["سفید", "خاکستری", "کرم"], hexes: ["#f4f1ea", "#9a9a98", "#d8cbb8"], materials: ["پلی‌استر", "پارچه مش", "فویل"], textures: ["هندسی", "مشبک", "مات"], images: [IMG.pleatedWindow, IMG.pleatedWindow, IMG.romanBlind] },
  { slug: "turk-panel", prefix: "PNL", names: ["ترک پنل آوین", "ترک پنل شهر", "ترک پنل مخمل"], fabrics: ["حریر", "کتان", "مخمل"], colors: ["دودی", "شیری", "زمردی"], hexes: ["#55575a", "#eee8dc", "#2f5a4a"], materials: ["پلی‌استر", "کتان", "مخمل"], textures: ["صاف", "بافت ریز", "سنگین"], images: [IMG.darkSheer, IMG.officeCity, IMG.greenVelvet] },
  { slug: "roller", prefix: "RLR", names: ["کرکره رول شفاف", "کرکره رول بلک‌اوت", "کرکره رول بامبو"], fabrics: ["پارچه شفاف", "بلک‌اوت", "بامبو"], colors: ["سفید", "دودی", "چوبی"], hexes: ["#f2efe8", "#5c5c5a", "#b08a5c"], materials: ["پلی‌استر", "فویل", "بامبو"], textures: ["صاف", "مات", "طبیعی"], images: [IMG.rollerWindow, IMG.officeBlinds, IMG.livingBamboo] },
  { slug: "cubism", prefix: "CUB", names: ["کوبیسم خط", "کوبیسم بافت", "کوبیسم شب"], fabrics: ["پارچه فنی", "کتان", "مخمل"], colors: ["خاکستری", "کرم", "سرمه‌ای"], hexes: ["#7c7c7a", "#d7c8b1", "#1e2b44"], materials: ["پلی‌استر", "کتان", "مخمل"], textures: ["هندسی", "مات", "سنگین"], images: [IMG.officeCity, IMG.officeBlinds, IMG.cityDrape] },
  { slug: "printed", prefix: "PRT", names: ["چاپ گل باستانی", "چاپ برگ طلایی", "چاپ هندسی"], fabrics: ["حریر", "کتان", "پارچه ترکیبی"], colors: ["طلایی", "سبز", "مسی"], hexes: ["#b58a3a", "#3e5b47", "#9b5b3d"], materials: ["پلی‌استر", "کتان", "ویسکوز"], textures: ["نقش‌دار", "مات", "درخشان"], images: [IMG.livingFloral, IMG.libraryDrape, IMG.goldFabric] },
  { slug: "aurora", prefix: "AUR", names: ["اورسی مه", "اورسی طلوع", "اورسی شب"], fabrics: ["تور", "حریر", "ساتن"], colors: ["شیری", "طلایی", "دودی"], hexes: ["#f0ebe0", "#d4b368", "#6a6b6d"], materials: ["پلی‌استر", "ساتن", "حریر"], textures: ["شفاف", "موجی", "درخشان"], images: [IMG.sheerLight, IMG.sheerWindow, IMG.darkSheer] },
  { slug: "zebra", prefix: "ZBR", names: ["زبرا نوار روشن", "زبرا دوبل", "زبرا بلک‌اوت"], fabrics: ["پارچه فنی", "دوبل", "بلک‌اوت"], colors: ["سفید/دودی", "کرم/قهوه‌ای", "خاکستری"], hexes: ["#e8e3d9", "#c7ad8c", "#8b8c8c"], materials: ["پلی‌استر", "فویل", "پارچه فنی"], textures: ["نواری", "مات", "صاف"], images: [IMG.zebraWindow, IMG.zebraWindow, IMG.rollerWindow] },
  { slug: "silk", prefix: "SLK", names: ["حریر شامپاینی", "حریر دودی", "حریر طلایی"], fabrics: ["حریر", "ساتن", "ابریشم مصنوعی"], colors: ["شامپاینی", "دودی", "طلایی"], hexes: ["#d7c3a4", "#8e8f91", "#c6a14f"], materials: ["پلی‌استر", "ساتن", "ویسکوز"], textures: ["درخشان", "نرم", "موجی"], images: [IMG.sheerLight, IMG.goldFabric, IMG.sheerWindow] },
  { slug: "velvet", prefix: "VLV", names: ["مخمل زمردی", "مخمل سرمه‌ای", "مخمل خاکی"], fabrics: ["مخمل", "مخمل کوبیده", "مخمل مات"], colors: ["زمردی", "سرمه‌ای", "خاکی"], hexes: ["#2f5a4a", "#1e2b44", "#8b7860"], materials: ["مخمل", "پنبه", "پلی‌استر"], textures: ["سنگین", "مخملی", "مات"], images: [IMG.greenVelvet, IMG.libraryDrape, IMG.furTexture] },
  { slug: "cotton", prefix: "CTN", names: ["کتان طبیعی", "کتان شسته", "کتان راه‌راه"], fabrics: ["کتان", "لینن", "کتان مخلوط"], colors: ["کرم", "خاکی", "سفید"], hexes: ["#d9c9ae", "#a58d70", "#f1ece2"], materials: ["کتان", "لینن", "پنبه"], textures: ["بافت طبیعی", "مات", "راه‌راه"], images: [IMG.beigeDrape, IMG.wovenTexture, IMG.livingBamboo] },
  { slug: "sheer", prefix: "SHR", names: ["تور شفاف", "تور کنفی", "تور ساتن"], fabrics: ["تور", "کنف", "ساتن"], colors: ["شیری", "طبیعی", "دودی"], hexes: ["#f2eee5", "#d8cebc", "#9b9c9c"], materials: ["پلی‌استر", "کنف", "ساتن"], textures: ["شفاف", "بافت باز", "نرم"], images: [IMG.sheerWindow, IMG.darkSheer, IMG.sheerLight] },
  { slug: "kitchen", prefix: "KTC", names: ["آشپزخانه کتان", "آشپزخانه رومن", "آشپزخانه شید"], fabrics: ["کتان", "پارچه فنی", "پارچه ضدلکه"], colors: ["سفید", "کرم", "خاکستری"], hexes: ["#f3efe7", "#ddceb8", "#8f9090"], materials: ["پلی‌استر", "کتان", "پارچه ضدآب"], textures: ["مات", "بافت ریز", "صاف"], images: [IMG.kitchen, IMG.romanWindow, IMG.rollerWindow] },
  { slug: "office", prefix: "OFC", names: ["اداری زبرا", "اداری رول", "اداری پنل"], fabrics: ["پارچه فنی", "اسکرین", "پلی‌استر"], colors: ["خاکستری", "سفید", "سرمه‌ای"], hexes: ["#8b8c8c", "#eeece7", "#24344f"], materials: ["پلی‌استر", "فایبرگلاس", "فویل"], textures: ["نواری", "مات", "صاف"], images: [IMG.officeBlinds, IMG.officeCity, IMG.rollerWindow] },
];

const PROJECTS: Array<{ title: string; categorySlug: string; subcategory?: string; cover: string; gallery: string[]; description: string }> = [
  { title: "پذیرایی مسکونی الهیه", categorySlug: "living-room", subcategory: "مدرن", cover: IMG.livingCity, gallery: [IMG.livingCity, IMG.sheerLight], description: "ترکیب حریر شامپاینی و پرده سنگین دودی برای کنترل نور و ایجاد عمق در نشیمن." },
  { title: "اتاق خواب لواسان", categorySlug: "bedroom", subcategory: "آرام", cover: IMG.bedroomGreen, gallery: [IMG.bedroomGreen, IMG.darkSheer], description: "مخمل زمردی و تور شفاف برای تاریکی کامل و حس آرامش در اتاق خواب اصلی." },
  { title: "سوئیت هتل ونک", categorySlug: "hotel", subcategory: "کلاسیک", cover: IMG.diningChandelier, gallery: [IMG.diningChandelier, IMG.grandLiving], description: "اجرای یکدست پرده‌های کلاسیک در ۱۲ سوئیت با جزئیات دست‌ساز." },
  { title: "ویلای کردان", categorySlug: "villa", subcategory: "فضای باز", cover: IMG.poolVilla, gallery: [IMG.poolVilla, IMG.sheerWindow], description: "پارچه‌های مقاوم در برابر نور و رطوبت برای نشیمن نیمه‌باز ویلا." },
  { title: "پذیرایی چاپی فرمانیه", categorySlug: "printed", subcategory: "سفارشی", cover: IMG.livingFloral, gallery: [IMG.livingFloral, IMG.libraryDrape], description: "نقش اختصاصی با الهام از فرش قدیمی خانواده و رنگ‌بندی سفارشی." },
  { title: "دفتر مدیریت برج آریان", categorySlug: "office", subcategory: "اداری", cover: IMG.officeCity, gallery: [IMG.officeCity, IMG.officeBlinds], description: "پنل‌های پارچه‌ای و زبرای موتورایز برای اتاق جلسات و دفتر مدیریت." },
  { title: "آشپزخانه سعادت‌آباد", categorySlug: "kitchen", subcategory: "روشن", cover: IMG.kitchen, gallery: [IMG.kitchen, IMG.romanWindow], description: "رومن کتان با پارچه ضدلکه؛ روشن، ساده و قابل نگهداری." },
  { title: "نشیمن زبرا پاسداران", categorySlug: "zebra", subcategory: "مدرن", cover: IMG.zebraWindow, gallery: [IMG.zebraWindow, IMG.rollerWindow], description: "زبرای دوبل برای تنظیم دقیق نور در نشیمن رو به غرب." },
  { title: "اتاق مهمان نیاوران", categorySlug: "roman", subcategory: "نرم", cover: IMG.romanWindow, gallery: [IMG.romanWindow, IMG.romanBlind], description: "رومن حریر با تاخوردگی‌های منظم و پرده تور لایه دوم." },
  { title: "پذیرایی کلاسیک زعفرانیه", categorySlug: "living-room", subcategory: "کلاسیک", cover: IMG.grandLiving, gallery: [IMG.grandLiving, IMG.diningChandelier], description: "پرده‌های سنگین با والان و منگوله؛ اجرای کامل دیوار تا دیوار." },
  { title: "اتاق کودک سعادت‌آباد", categorySlug: "bedroom", subcategory: "کودک", cover: IMG.livingShades, gallery: [IMG.livingShades, IMG.sheerWindow], description: "شید بلک‌اوت با پارچه ضدحساسیت و رنگ‌بندی گرم." },
  { title: "لابی ساختمان ونک", categorySlug: "turk-panel", subcategory: "تجاری", cover: IMG.cityDrape, gallery: [IMG.cityDrape, IMG.officeCity], description: "ترک پنل‌های بلند برای دهانه بزرگ لابی و کنترل نور طبیعی." },
  { title: "پروژه پرده رول — دفتر شمال", categorySlug: "roller", subcategory: "اداری", cover: "/images/projects/IMG_0571.JPG", gallery: ["/images/projects/IMG_0571.JPG", "/images/projects/IMG_0572.JPG"], description: "اجرای رول بلک‌اوت در دفتر اداری با نصب بدون لنگ." },
  { title: "پروژه پرده رول — پنجره غربی", categorySlug: "shade", subcategory: "مسکونی", cover: "/images/projects/IMG_1145.JPG", gallery: ["/images/projects/IMG_1145.JPG"], description: "شید اسکرین برای کاهش گرمای غروب بدون از دست دادن دید." },
  { title: "پروژه زبرا — اتاق جلسه", categorySlug: "zebra", subcategory: "اداری", cover: "/images/projects/IMG_1207.JPG", gallery: ["/images/projects/IMG_1207.JPG"], description: "زبرای دوبل در اتاق جلسه برای نمایش اسلاید و نور کنترل‌شده." },
  { title: "پروژه پلیسه — آپارتمان مرکز", categorySlug: "pleated", subcategory: "مسکونی", cover: "/images/projects/IMG_2944.JPG", gallery: ["/images/projects/IMG_2944.JPG"], description: "پلیسه روز و شب با نصب کم‌عمق روی پنجره کوچک." },
  { title: "پروژه رومن — اتاق مهمان", categorySlug: "roman", subcategory: "مسکونی", cover: "/images/projects/IMG_2945.JPG", gallery: ["/images/projects/IMG_2945.JPG"], description: "رومن پارچه‌ای با آستر بلک‌اوت برای اتاق مهمان." },
  { title: "پروژه پنل — نشیمن بزرگ", categorySlug: "turk-panel", subcategory: "مسکونی", cover: "/images/projects/IMG_3158.JPG", gallery: ["/images/projects/IMG_3158.JPG"], description: "ترک پنل سه‌تکه برای پوشش کامل دهانه بزرگ نشیمن." },
  { title: "پروژه شید — پنجره آشپزخانه", categorySlug: "kitchen", subcategory: "مسکونی", cover: "/images/projects/IMG_3159.JPG", gallery: ["/images/projects/IMG_3159.JPG"], description: "شید ضدلکه برای آشپزخانه با استفاده روزانه." },
  { title: "پروژه زبرا — اتاق خواب", categorySlug: "bedroom", subcategory: "مسکونی", cover: "/images/projects/IMG_3775.JPG", gallery: ["/images/projects/IMG_3775.JPG"], description: "زبرا بلک‌اوت برای تاریکی کامل اتاق خواب." },
];

const COLLECTIONS = [
  { title: "کلاسیک طلایی", slug: "classic-gold", description: "پرده‌های سنگین، والان و جزئیات دست‌ساز برای فضاهای رسمی.", coverImage: IMG.grandLiving, order: 1, categories: ["velvet", "silk", "living-room"], projectTitles: ["پذیرایی کلاسیک زعفرانیه", "سوئیت هتل ونک", "اتاق مهمان نیاوران"] },
  { title: "نور و حریر", slug: "light-sheer", description: "لایه‌های شفاف و درخشان برای خانه‌ای روشن و سبک.", coverImage: IMG.sheerLight, order: 2, categories: ["sheer", "silk", "aurora"], projectTitles: ["پذیرایی مسکونی الهیه", "اتاق خواب لواسان", "اتاق مهمان نیاوران"] },
  { title: "مخمل و عمق", slug: "velvet-depth", description: "رنگ‌های غنی و بافت سنگین برای حس گرمای زمستانی.", coverImage: IMG.greenVelvet, order: 3, categories: ["velvet", "cotton", "turk-panel"], projectTitles: ["اتاق خواب لواسان", "لابی ساختمان ونک", "پذیرایی کلاسیک زعفرانیه"] },
  { title: "شهر و شیشه", slug: "urban-glass", description: "راهکارهای مینیمال برای دفاتر و آپارتمان‌های امروزی.", coverImage: IMG.officeCity, order: 4, categories: ["office", "roller", "zebra"], projectTitles: ["دفتر مدیریت برج آریان", "نشیمن زبرا پاسداران", "پروژه زبرا — اتاق جلسه"] },
];

const PRODUCTS = [
  { name: "فینیال دکوراتیو طلایی", slug: "decorative-finial", categorySlug: "finial", image: IMG.accessoriesGold, description: "سرمیله دکوراتیو طلایی برای پرده کلاسیک و نصب روی ریل." },
  { name: "نوار حاشیه مخمل", slug: "decorative-border", categorySlug: "border", image: IMG.accessoriesRing, description: "نوار حاشیه مخملی برای لبه‌دوزی و تکمیل پرده." },
  { name: "منگوله مخمل طلایی", slug: "velvet-tassel", categorySlug: "tassel", image: IMG.accessoriesGold, description: "منگوله دست‌ساز با نخ مخمل و بند طلایی." },
  { name: "بند نگهدارنده برنزی", slug: "bronze-tieback", categorySlug: "tieback", image: IMG.tieback, description: "بند نگهدارنده فلزی با روکش برنز مات." },
  { name: "حاشیه ابریشمی", slug: "silk-border", categorySlug: "border", image: IMG.accessoriesRing, description: "حاشیه ابریشمی با دوخت تمیز برای پرده‌های رسمی." },
  { name: "فینیال کریستال", slug: "crystal-finial", categorySlug: "finial", image: IMG.accessoriesRing, description: "فینیال کریستال و فلز برای پایان‌بندی ریل پرده." },
  { name: "میخ‌سر مسی", slug: "copper-nailhead", categorySlug: "nailhead", image: IMG.accessoriesRing, description: "میخ‌سر مسی برای تزئین لبه والان و پنل." },
  { name: "ریشه مخمل", slug: "velvet-fringe", categorySlug: "fringe", image: IMG.wovenTexture, description: "ریشه مخمل با طول سفارشی برای تکمیل لبه پرده." },
  { name: "ست حلقه پرده", slug: "curtain-rings", categorySlug: "accessories", image: IMG.accessoriesRing, description: "ست حلقه فلزی با رنگ ثابت و حرکت نرم روی میله." },
  { name: "منگوله ابریشمی", slug: "silk-tassel", categorySlug: "tassel", image: IMG.accessoriesGold, description: "منگوله ابریشمی برای پرده‌های کلاسیک و رسمی." },
];

const SHOP_CATEGORY_IMAGES: Record<string, string> = {
  accessories: IMG.accessoriesGold,
  finial: IMG.accessoriesGold,
  border: IMG.accessoriesRing,
  nailhead: IMG.accessoriesRing,
  tassel: IMG.accessoriesGold,
  fringe: IMG.wovenTexture,
  tieback: IMG.tieback,
};

const HERO_SLIDES = [
  { space: "پذیرایی", title: "پرده‌هایی که فضا را تعریف می‌کنند", subtitle: "طراحی، بافت و نور؛ با مشاوره تخصصی تیم آنتیک.", image: IMG.livingCity },
  { space: "آشپزخانه", title: "نور را کنترل کنید، زیبایی را نگه دارید", subtitle: "راهکاری عملی و هماهنگ با دکوراسیون آشپزخانه.", image: IMG.kitchen },
  { space: "اتاق خواب", title: "آرامش در سکوت مخمل", subtitle: "حریم خصوصی و بافتی نرم برای آرام‌ترین اتاق خانه.", image: IMG.bedroomGreen },
  { space: "فضاهای ویژه", title: "برای هر فضا، یک راهکار اختصاصی", subtitle: "از پنجره‌های نامتعارف تا پروژه‌های تجاری و اداری.", image: IMG.diningChandelier },
];

const PAGE_HEROES = {
  catalog: { eyebrow: "کاتالوگ", title: "کاتالوگ پرده آنتیک", description: "مدل‌ها را بر اساس دسته، بافت و رنگ مرور کنید و برای انتخاب دقیق‌تر با ما مشورت کنید.", image: IMG.officeCity },
  shop: { eyebrow: "فروشگاه", title: "اکسسوری‌های پرده", description: "جزئیات کوچک، تفاوت بزرگ: فینیال، حاشیه، منگوله و ملزومات تکمیل پرده.", image: IMG.accessoriesGold },
  projects: { eyebrow: "نمونه‌های اجرا", title: "گالری پروژه‌ها", description: "نگاهی به فضاهایی که با پرده آنتیک شکل گرفته‌اند.", image: IMG.livingCity },
  about: { eyebrow: "آشنایی با آنتیک", title: "درباره پرده آنتیک", description: "با پرده آنتیک، تیم و مسیر کاری آن آشنا شوید؛ از مشاوره و انتخاب پارچه تا ساخت، نصب و پشتیبانی.", image: IMG.grandLiving },
  contact: { eyebrow: "تماس با ما", title: "تماس و مشاوره", description: "برای مشاوره طراحی، هماهنگی بازدید یا سفارش پرده پیام بگذارید یا مستقیم تماس بگیرید.", image: IMG.diningChandelier },
};

async function seedCategoryVisuals() {
  for (const visual of CATEGORY_VISUALS) {
    const category = await prisma.curtainCategory.findUnique({ where: { slug: visual.slug } });
    if (!category) continue;
    await prisma.curtainCategory.update({
      where: { slug: visual.slug },
      data: {
        image: category.image || visual.image,
        backgroundImage: category.backgroundImage || visual.background,
        description: category.description || visual.description,
      },
    });
  }
  console.log("Category visuals ready");
}

async function seedModels() {
  let created = 0;
  for (const group of CATALOG_MODELS) {
    for (let index = 0; index < group.names.length; index += 1) {
      const code = `ANT-${group.prefix}-${101 + index}`;
      const existing = await prisma.curtainModel.findFirst({ where: { code } });
      if (existing) continue;
      const colorIndex = index % group.colors.length;
      await prisma.curtainModel.create({
        data: {
          code,
          name: group.names[index],
          categorySlug: group.slug,
          fabric: group.fabrics[index % group.fabrics.length],
          color: group.colors[colorIndex],
          colorCode: group.hexes[colorIndex],
          material: group.materials[index % group.materials.length],
          texture: group.textures[index % group.textures.length],
          image: group.images[index % group.images.length],
          installImage: index === 0 ? group.images[(index + 1) % group.images.length] : null,
          installStatus: "approved",
          description: `${group.names[index]} از مجموعه پرده آنتیک؛ با پارچه ${group.fabrics[index % group.fabrics.length]} و رنگ ${group.colors[colorIndex]} مناسب ${group.slug === "office" ? "فضای اداری" : "فضای مسکونی و پذیرایی"}.`,
        },
      });
      created += 1;
    }
  }
  console.log(`Curtain models: ${created} created`);
}

async function seedProjects() {
  const createdProjects: Array<{ id: string; title: string; categorySlug: string }> = [];
  for (const project of PROJECTS) {
    const existing = await prisma.project.findFirst({ where: { title: project.title } });
    if (existing) {
      createdProjects.push({ id: existing.id, title: existing.title, categorySlug: existing.categorySlug });
      continue;
    }
    const row = await prisma.project.create({
      data: {
        title: project.title,
        description: project.description,
        coverImage: project.cover,
        images: JSON.stringify(project.gallery),
        categorySlug: project.categorySlug,
        subcategory: project.subcategory || null,
      },
    });
    createdProjects.push({ id: row.id, title: row.title, categorySlug: row.categorySlug });
  }
  console.log(`Projects: ${createdProjects.length} available`);
  return createdProjects;
}

async function seedCollections(projects: Array<{ id: string; title: string; categorySlug: string }>) {
  for (const collection of COLLECTIONS) {
    const row = await prisma.collection.upsert({
      where: { slug: collection.slug },
      update: {
        title: collection.title,
        description: collection.description,
        coverImage: collection.coverImage,
        order: collection.order,
        active: true,
      },
      create: {
        title: collection.title,
        slug: collection.slug,
        description: collection.description,
        coverImage: collection.coverImage,
        order: collection.order,
        active: true,
      },
    });

    for (const categorySlug of collection.categories) {
      const category = await prisma.curtainCategory.findUnique({ where: { slug: categorySlug } });
      if (!category) continue;
      await prisma.collectionCategory.upsert({
        where: { collectionId_categoryId: { collectionId: row.id, categoryId: category.id } },
        update: {},
        create: { collectionId: row.id, categoryId: category.id },
      });
    }

    for (const projectTitle of collection.projectTitles) {
      const project = projects.find((p) => p.title === projectTitle);
      if (!project) continue;
      await prisma.collectionProject.upsert({
        where: { collectionId_projectId: { collectionId: row.id, projectId: project.id } },
        update: {},
        create: { collectionId: row.id, projectId: project.id },
      });
    }
  }
  console.log("Collections ready");
}

async function seedProducts() {
  for (const [slug, image] of Object.entries(SHOP_CATEGORY_IMAGES)) {
    const category = await prisma.shopCategory.findUnique({ where: { slug } });
    if (!category) continue;
    await prisma.shopCategory.update({ where: { slug }, data: { image: category.image || image } });
  }

  for (const product of PRODUCTS) {
    const category = await prisma.shopCategory.findUnique({ where: { slug: product.categorySlug } });
    const existing = await prisma.product.findUnique({ where: { slug: product.slug } });
    if (existing) {
      await prisma.product.update({
        where: { slug: product.slug },
        data: {
          image: existing.image || product.image,
          gallery: existing.gallery || JSON.stringify([product.image]),
          description: existing.description || product.description,
          categoryId: existing.categoryId || category?.id || null,
          visible: true,
        },
      });
      continue;
    }
    await prisma.product.create({
      data: {
        name: product.name,
        slug: product.slug,
        description: product.description,
        image: product.image,
        gallery: JSON.stringify([product.image]),
        categoryId: category?.id || null,
        visible: true,
        sortOrder: Object.keys(SHOP_CATEGORY_IMAGES).length + 1,
      },
    });
  }
  console.log("Products ready");
}

async function seedSiteSettings() {
  const existing = await prisma.siteSetting.findUnique({ where: { key: "main" } });
  const data = {
    heroSlides: JSON.stringify(HERO_SLIDES),
    pageHeroes: JSON.stringify(PAGE_HEROES),
    organizationName: "پرده آنتیک",
  };
  if (existing) {
    await prisma.siteSetting.update({ where: { key: "main" }, data });
  } else {
    await prisma.siteSetting.create({ data: { key: "main", ...data } });
  }
  console.log("Site settings ready");
}

async function main() {
  console.log("Demo seed — writing showcase content (idempotent)");
  await seedCategoryVisuals();
  await seedModels();
  const projects = await seedProjects();
  await seedCollections(projects);
  await seedProducts();
  await seedSiteSettings();
  console.log("Demo seed complete.");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
