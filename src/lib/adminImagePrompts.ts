function describeContext(values: Array<unknown>) {
  return values
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .join(" · ");
}

export function buildEntityImagePrompt(input: {
  entity: string;
  title: string;
  fieldLabel: string;
  fieldKey: string;
  record: Record<string, unknown>;
}) {
  const recordName = describeContext([
    input.record.name,
    input.record.title,
    input.record.code,
  ]);
  const description = describeContext([
    input.record.description,
    input.record.fabric,
    input.record.material,
    input.record.texture,
    input.record.color,
    input.record.color_code,
    input.record.categorySlug,
    input.record.category_slug,
  ]);
  const identity = recordName ? `موضوع فعلی «${recordName}»` : `موضوع مربوط به بخش «${input.title}»`;
  const details = description ? ` مشخصات موجود: ${description}.` : "";

  if (input.entity === "CurtainModel") {
    return `یک عکس واقعی، دقیق و باکیفیت برای تصویر کاتالوگی پارچهٔ پرده بساز؛ ${identity}.${details} نمای نزدیک از سطح پارچه، نور خنثی و نرم، رنگ و بافت طبیعی، طرح خوانا و بدون اغراق، پارچه تمام قاب را پر کند. بدون اتاق، پردهٔ نصب‌شده، نوشته، لوگو یا حاشیه؛ خروجی باید برای نمایش خود نمونهٔ پارچه مناسب باشد.`;
  }
  if (input.entity === "Project") {
    return `یک عکس ادیتوریال واقع‌گرایانه از پروژهٔ اجراشدهٔ پرده برای صفحهٔ نمونه‌کار بساز؛ ${identity}.${details} فضای داخلی ایرانیِ مرتب و باورپذیر، نور طبیعی، دوخت و نصب پردهٔ دقیق، ترکیب‌بندی حرفه‌ای و بدون متن/لوگو/واترمارک. شبیه عکس واقعی عکاس معماری باشد، نه رندر سه‌بعدی.`;
  }
  if (input.entity === "Collection") {
    return `یک تصویر کاور حرفه‌ای برای مجموعهٔ محصولات پرده بساز؛ ${identity}.${details} یک صحنهٔ داخلی واقعی با پردهٔ شاخص و هماهنگ با نام مجموعه، نور طبیعی، ترکیب‌بندی خلوت، بدون نوشته و لوگو، مناسب کاور وب.`;
  }
  if (input.entity === "CurtainCategory") {
    return `یک تصویر نماینده و واقع‌گرایانه برای دستهٔ «${recordName || input.title}» در کاتالوگ پرده بساز.${details} یک پنجره و پرده با فرم/مکانیزم متناسب با همین دسته، فضای داخلی شیک اما باورپذیر، نور طبیعی، بدون نوشته، لوگو یا واترمارک.`;
  }
  const purpose = input.fieldKey.toLowerCase().includes("gallery") || input.fieldKey.toLowerCase().includes("images")
    ? "یک تصویر متفاوت برای گالری"
    : `یک تصویر مناسب برای فیلد «${input.fieldLabel}»`;
  return `${purpose} در صفحهٔ «${input.title}» بساز؛ ${identity}.${details} عکس باکیفیت، واقع‌گرایانه و کاربردی برای وب‌سایت پرده و دکوراسیون، ترکیب‌بندی ساده و بدون نوشته، لوگو یا واترمارک.`;
}

export function buildCurtainSwatchPrompt(category: string, subcategory?: string) {
  const details = describeContext([category, subcategory]);
  return `یک عکس کاتالوگی واقع‌گرایانه از یک نمونه پارچهٔ پرده با ویژگی‌های مناسب دستهٔ «${details || "پرده"}» تولید کن. پارچه به‌صورت تخت و از روبه‌رو تمام قاب را بپوشاند؛ بافت و تکرار نقش واضح، اندازهٔ طرح طبیعی و رنگ‌ها وفادار به یک نمونهٔ واقعی باشند. نور یکنواخت خنثی، بدون پرسپکتیو، چین عمیق، دست، میز، اشیای تزئینی، نوشته، کد محصول، لوگو یا حاشیه؛ تصویر برای ثبت یک برگ کاتالوگ پارچه استفاده می‌شود.`;
}

export function buildRenderTemplatePrompt(category: string, slug: string) {
  return `یک عکس مرجع روبه‌رو و فوتورئال از پردهٔ «${category}» برای قالب موتور تعویض پارچه بساز (دسته: ${slug}). کل سطح پارچه‌ای که باید بعداً جایگزین شود باید یکدست و تخت به رنگ chroma key سبز خالص #00FF00 باشد؛ بدون چین، سایه، بافت یا گرادیان روی سطح سبز. قاب، کاست، ریل و یراق‌آلات واقعی و غیراخضر باقی بمانند. پرده کاملاً داخل کادر، نمای مستقیم، نور یکنواخت، پس‌زمینهٔ سادهٔ خنثی و جدا از سطح سبز. هیچ نوشته، لوگو یا واترمارکی نساز. این فایل باید برای جداسازی chroma مناسب باشد و پیش از استفاده نیاز به بازبینی دستی دارد.`;
}

export function buildInstallReferencePrompt(category: string, slug: string) {
  return `یک تصویر AI فوتورئال و شبیه عکس از صحنهٔ شبیه‌سازی‌شدهٔ نصب پردهٔ «${category}» (دسته: ${slug}) در فضای داخلی ایرانیِ خوش‌نور بساز. فرم پرده، کاست/ریل و نحوهٔ آویختن با نوع پرده سازگار و بافت پارچه و نورپردازی طبیعی باشد. نمای مستقیم و قابل مقایسه، بدون نوشته، لوگو، واترمارک و جلوهٔ رندر سه‌بعدی. این تصویر ساختگی است؛ نباید به‌عنوان مستند نصب واقعی یا نمونهٔ پروژهٔ انجام‌شده نمایش داده شود.`;
}

export function buildPageHeroPrompt(input: {
  page: string;
  title: string;
  description?: string;
  kind?: "page" | "home-slide";
}) {
  const details = describeContext([input.title, input.description]);
  if (input.kind === "home-slide") {
    return `یک تصویر افقی سینمایی و فوتورئال برای بنر صفحهٔ اصلی سایت پرده بساز؛ موضوع: ${details || "دکوراسیون پنجره و پرده"}. صحنهٔ داخلی شیک اما واقعی با پردهٔ باکیفیت و نور طبیعی، ترکیب‌بندی عریض ۴:۳ و فضای منفی آرام برای قرارگیری تیتر روی تصویر. هیچ متن، لوگو یا واترمارکی تولید نکن.`;
  }
  return `یک تصویر افقی و فوتورئال برای پس‌زمینهٔ Hero صفحهٔ «${input.page}» بساز. موضوع و محتوای صفحه: ${details || input.page}. مرتبط با تجربهٔ طراحی، انتخاب و اجرای پرده، فضای داخلی واقعی، نور طبیعی و ترکیب‌بندی خلوت با فضای منفی برای تیتر سایت؛ بدون نوشته، لوگو یا واترمارک.`;
}

export function buildWindowViewPrompt() {
  return "یک عکس عریض و فوتورئال از فضای داخلی روشن با یک پنجرهٔ بزرگ و خالی برای استفاده به‌عنوان پس‌زمینهٔ پیش‌نمایش پرده بساز. پنجره روبه‌رو و واضح باشد، قاب و دیوار طبیعی، نور روز نرم، ترکیب‌بندی ساده و بدون هیچ پرده، کرکره، گیاه یا مانع جلوی پنجره؛ بدون نوشته، لوگو یا واترمارک.";
}

export function buildHarmonyBackgroundPrompt(material: string) {
  return `یک تصویر پس‌زمینهٔ تزئینی و فوتورئال برای کارت نمایش بافت «${material}» بساز؛ بافت پارچه‌ای نزدیک، آرام و هماهنگ با رنگ‌های طبیعی کرم/خاکی، نور نرم و کنتراست کم تا متن وب روی آن خوانا بماند. تصویر انتزاعی و بدون شیء مشخص، لباس، نوشته، لوگو یا واترمارک باشد.`;
}

export function buildProductImagePrompt(input: {
  name: string;
  description?: string;
  gallery?: boolean;
}) {
  const details = describeContext([input.name, input.description]);
  const purpose = input.gallery ? "یک نمای مکمل و متفاوت برای گالری" : "یک تصویر کاور واضح و کاتالوگی";
  return `${purpose} برای محصول فروشگاه «${details || "محصول دکوراسیون منزل"}» بساز. محصول سوژهٔ اصلی و دقیقاً قابل تشخیص، نورپردازی استودیویی طبیعی، پس‌زمینهٔ تمیز و سبک عکاسی تجارت الکترونیک، رنگ واقعی، بدون نوشته، برچسب قیمت، لوگو یا واترمارک. اگر شرح محصول برای تعیین ظاهر کافی نیست، تصویر خنثی و عمومی دکوراسیون بساز و ویژگی ساختگی به آن نسبت نده.`;
}

export function buildLogoPrompt() {
  return "یک نماد گرافیکی مینیمال و حرفه‌ای برای برند فارسی پرده و دکوراسیون «آنتیک» طراحی کن؛ فرم انتزاعی الهام‌گرفته از چین پرده و قاب پنجره، خطوط تمیز، خوانا در اندازهٔ کوچک، پس‌زمینهٔ شفاف یا سفید و پالت طلایی مات و زغالی. هیچ حرف، نوشته، تایپوگرافی، حاشیه یا واترمارکی تولید نکن؛ فقط خود نماد تصویری، چون نوشته باید جداگانه در وب‌سایت بیاید.";
}

export function buildGenericMediaPrompt() {
  return "یک تصویر فوتورئال و باکیفیت برای وب‌سایت فارسی طراحی و اجرای پرده و دکوراسیون داخلی بساز. ترکیب‌بندی روشن و حرفه‌ای، رنگ و بافت طبیعی، مناسب استفاده در وب؛ بدون نوشته، لوگو یا واترمارک. در پنجرهٔ بعدی می‌توانید کاربرد دقیق‌تر این تصویر را به پرامپت اضافه کنید.";
}
