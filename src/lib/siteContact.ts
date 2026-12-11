/**
 * Single source for public contact info — change once for the whole site.
 *
 * Verified against the brand's Instagram profile (@pardeh_aantik):
 * - both mobile numbers are listed in the profile bio
 * - the showroom address (Qazvin) is in the bio and post captions
 * Working hours are set by the owner. The official domain is
 * pardehantic.ir (antic-curtain.ir has no DNS records).
 */
export const SITE_URL = "https://pardehantic.ir";

export const SITE_PHONE = "09362941292";
export const SITE_PHONE_DISPLAY = "۰۹۳۶-۲۹۴-۱۲۹۲";
export const SITE_PHONE_HREF = `tel:${SITE_PHONE}`;

export const SITE_PHONE_SECONDARY = "09373317227";
export const SITE_PHONE_SECONDARY_DISPLAY = "۰۹۳۷-۳۳۱-۷۲۲۷";
export const SITE_PHONE_SECONDARY_HREF = `tel:${SITE_PHONE_SECONDARY}`;

export const SITE_EMAIL = "info@pardehantic.ir";

export const SITE_ADDRESS =
  "قزوین، پونک، بلوار امیرکبیر، خیابان قائم جنوبی (نبش شهدای غواص)";

export const SITE_HOURS = "شنبه تا پنجشنبه، ۹ تا ۲۲";

export const SITE_INSTAGRAM_URL = "https://www.instagram.com/pardeh_aantik/";
export const SITE_INSTAGRAM_HANDLE = "@pardeh_aantik";

const WHATSAPP_TEXT = encodeURIComponent(
  "سلام، برای مشاوره و انتخاب پرده پیام می‌فرستم.",
);
export const SITE_WHATSAPP_URL = `https://wa.me/98${SITE_PHONE.slice(1)}?text=${WHATSAPP_TEXT}`;
export const SITE_WHATSAPP_SECONDARY_URL = `https://wa.me/98${SITE_PHONE_SECONDARY.slice(1)}?text=${WHATSAPP_TEXT}`;
