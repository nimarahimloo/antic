/**
 * Iranian mobile helpers. Mirrors the backend normalization in
 * `backend/src/routes/auth.ts` (`normPhone`) so client validation predicts
 * the server result instead of failing only after a round-trip.
 */

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Convert Persian/Arabic-Indic digits to Latin digits. */
export function toLatinDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (ch) => {
    const persian = PERSIAN_DIGITS.indexOf(ch);
    if (persian >= 0) return String(persian);
    return String(ARABIC_DIGITS.indexOf(ch));
  });
}

/**
 * Normalize a mobile number the same way the backend does:
 * trim separators, map +98/98 prefixes to a leading 0, keep digits only.
 */
export function normalizeIranMobile(raw: string): string {
  let s = toLatinDigits(String(raw || ""))
    .trim()
    .replace(/[\s\-()]/g, "");
  if (s.startsWith("+98")) s = "0" + s.slice(3);
  if (s.startsWith("98") && s.length >= 12) s = "0" + s.slice(2);
  return s.replace(/\D/g, "");
}

/** Valid Iranian mobiles are 11 digits starting with 09 (backend rule). */
export function isValidIranMobile(raw: string): boolean {
  return /^09\d{9}$/.test(normalizeIranMobile(raw));
}
