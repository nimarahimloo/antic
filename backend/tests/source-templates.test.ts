import { describe, expect, test } from "bun:test";
import fs from "fs";
import path from "path";
import {
  resolveUploadPath,
  uploadFileExists,
} from "../src/lib/uploadPaths.ts";
import {
  SOURCE_TEMPLATES_BY_SLUG,
  findSourceTemplatesDir,
  sourceTemplateSpec,
} from "../src/services/sourceTemplates.ts";

const INSTALL_SLUGS = [
  "shade",
  "roman",
  "pleated",
  "turk-panel",
  "roller",
  "cubism",
  "printed",
  "aurora",
  "zebra",
  "silk",
  "velvet",
  "cotton",
  "sheer",
  "kitchen",
  "office",
];

describe("upload path resolution", () => {
  test("keeps nested media folders instead of flattening to basename", () => {
    const resolved = resolveUploadPath("/uploads/media/public/2026/12/x.webp");
    expect(resolved).toContain(path.join("media", "public", "2026", "12", "x.webp"));
  });

  test("rejects traversal and non-upload paths", () => {
    expect(resolveUploadPath("/uploads/../secret.txt")).toBeNull();
    expect(resolveUploadPath("/images/templates/a.png")).toBeNull();
    expect(resolveUploadPath("https://example.com/a.jpg")).toBeNull();
    expect(uploadFileExists("/uploads/media/public/2026/12/does-not-exist.webp")).toBe(false);
  });
});

describe("bundled source templates", () => {
  test("every install category slug has a source spec", () => {
    for (const slug of INSTALL_SLUGS) {
      expect(sourceTemplateSpec(slug, null)?.file, slug).toBeTruthy();
      expect(SOURCE_TEMPLATES_BY_SLUG[slug]?.file, slug).toBeTruthy();
    }
  });

  test("mechanism fallback covers drape-only categories", () => {
    expect(sourceTemplateSpec("unknown-slug", "drape")?.file).toBeTruthy();
    expect(sourceTemplateSpec("unknown-slug", "roman")?.file).toContain("Roman");
  });

  test("mapped source photos exist in the repo when the dir is present", () => {
    const dir = findSourceTemplatesDir();
    if (!dir) return; // backend-only deployment without the frontend public dir
    for (const spec of Object.values(SOURCE_TEMPLATES_BY_SLUG)) {
      expect(fs.existsSync(path.join(dir, spec.file)), spec.file).toBe(true);
    }
  });
});
