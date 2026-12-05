export function mediaUrl(src: string | null | undefined): string {
  if (!src || typeof src !== "string") return "";
  const s = src.trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s) || s.startsWith("data:") || s.startsWith("blob:")) return s;
  if (s.startsWith("/")) return s;
  return `/uploads/${s.replace(/^\.?\/?uploads\//, "")}`;
}
