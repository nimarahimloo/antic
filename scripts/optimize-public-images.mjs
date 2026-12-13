// Re-encode oversized images under public/images in place (same filename):
// cap the longest side at 1920px and recompress. Only replaces a file when
// the result is smaller. Usage: node scripts/optimize-public-images.mjs [--dry]
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve("public/images");
const MAX_DIM = 1920;
const MIN_BYTES = 200 * 1024;
const DRY = process.argv.includes("--dry");

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

const files = (await walk(ROOT)).filter((f) => /\.(jpe?g|png)$/i.test(f));
let totalBefore = 0;
let totalAfter = 0;
let changed = 0;
let skippedSmall = 0;

for (const file of files) {
  const before = (await stat(file)).size;
  if (before < MIN_BYTES) {
    skippedSmall++;
    continue;
  }
  totalBefore += before;
  const ext = path.extname(file).toLowerCase();
  let pipe = sharp(file, { failOn: "none" }).rotate().resize({
    width: MAX_DIM,
    height: MAX_DIM,
    fit: "inside",
    withoutEnlargement: true,
  });
  pipe =
    ext === ".png"
      ? pipe.png({ compressionLevel: 9, adaptiveFiltering: true })
      : pipe.jpeg({ quality: 82, mozjpeg: true, progressive: true });
  const buf = await pipe.toBuffer();
  if (buf.length >= before) {
    totalAfter += before;
    continue;
  }
  totalAfter += buf.length;
  changed++;
  console.log(
    `${DRY ? "[dry] " : ""}${path.relative(ROOT, file)}: ${(before / 1024).toFixed(0)}KB -> ${(buf.length / 1024).toFixed(0)}KB`,
  );
  if (!DRY) {
    const tmp = `${file}.opt-tmp`;
    await sharp(buf).toBuffer().then(() => {}); // sanity: buffer is valid
    const { writeFile, rename } = await import("node:fs/promises");
    await writeFile(tmp, buf);
    await rename(tmp, file);
  }
}

console.log(
  `files=${files.length} processed=${changed} skippedSmall=${skippedSmall} before=${(totalBefore / 1048576).toFixed(1)}MB after=${(totalAfter / 1048576).toFixed(1)}MB saved=${(((totalBefore - totalAfter) / 1048576).toFixed(1))}MB${DRY ? " (dry run)" : ""}`,
);
