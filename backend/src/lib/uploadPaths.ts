/**
 * Resolve public upload URLs ("/uploads/...") to files on disk.
 *
 * Media uploads keep nested date folders (media/public/YYYY/MM/...), so the
 * full web path must be preserved. Flattening with path.basename() loses the
 * nested folders and the file is never found — templates/fabric photos then
 * look "missing" even though they exist on disk.
 */
import fs from "fs";
import path from "path";

export function uploadsRoot(): string {
  return path.resolve(process.env.UPLOAD_DIR || "./uploads");
}

/**
 * Map a public upload path to its file under the uploads root.
 * Returns null for remote URLs and for paths that would escape the root.
 */
export function resolveUploadPath(publicPath: string | null | undefined): string | null {
  if (!publicPath) return null;
  const clean = publicPath.split("?")[0].split("#")[0];
  if (!clean.startsWith("/uploads/")) return null;
  const rel = clean.slice("/uploads/".length);
  if (!rel) return null;
  const root = uploadsRoot();
  const resolved = path.resolve(root, rel);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) return null;
  return resolved;
}

/** True when the uploaded file exists on disk and is non-trivial. */
export function uploadFileExists(publicPath: string | null | undefined): boolean {
  const local = resolveUploadPath(publicPath);
  if (!local) return false;
  try {
    return fs.existsSync(local) && fs.statSync(local).size > 100;
  } catch {
    return false;
  }
}
