import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import sharp from "sharp";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { clearTemplateCache, renderInstallImage } from "../src/services/installEngine.js";

let workDir = "";
let sequence = 0;

async function writeRgba(name: string, width: number, height: number, pixelAt: (x: number, y: number) => [number, number, number, number]) {
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const pixel = pixelAt(x, y);
      data[i] = pixel[0];
      data[i + 1] = pixel[1];
      data[i + 2] = pixel[2];
      data[i + 3] = pixel[3];
    }
  }
  const file = path.join(workDir, name);
  await sharp(data, { raw: { width, height, channels: 4 } }).png().toFile(file);
  return file;
}

async function render(templatePath: string, fabricPath: string, options: { maxWidth?: number; fabricScale?: number } = {}) {
  const outDir = path.join(workDir, `out-${sequence++}`);
  const result = await renderInstallImage({
    templatePathOrUrl: templatePath,
    fabricPathOrUrl: fabricPath,
    outDir,
    style: "shade",
    ...options,
  });
  const { data, info } = await sharp(result.filePath).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { result, data, width: info.width, height: info.height, channels: info.channels };
}

function rgb(image: { data: Buffer; width: number; channels: number }, x: number, y: number) {
  const i = (y * image.width + x) * image.channels;
  return [image.data[i]!, image.data[i + 1]!, image.data[i + 2]!];
}

beforeAll(async () => {
  workDir = await fs.mkdtemp(path.join(os.tmpdir(), "antic-install-engine-"));
});

beforeEach(() => {
  sequence = 0;
  clearTemplateCache();
});

afterAll(async () => {
  clearTemplateCache();
  if (workDir) await fs.rm(workDir, { recursive: true, force: true });
});

describe("install image renderer", () => {
  test("applies the chroma mask only to green and preserves pixels outside it", async () => {
    const template = await writeRgba("masked-template.png", 32, 16, (x, y) =>
      x >= 4 && x <= 27 && y >= 3 && y <= 12
        ? [0, 255, 0, 255]
        : [34, 68, 104, 255],
    );
    const fabric = await writeRgba("solid-fabric.png", 48, 32, () => [210, 45, 80, 255]);
    const image = await render(template, fabric);

    const background = rgb(image, 0, 0);
    expect(background.every((value, channel) => Math.abs(value - [34, 68, 104][channel]!) <= 9)).toBe(true);
    const replaced = rgb(image, 15, 8);
    expect(Math.abs(replaced[0]! - replaced[1]!) + Math.abs(replaced[0]! - replaced[2]!)).toBeGreaterThan(90);
    expect(replaced[1]).toBeLessThan(150);
    expect(image.result.coverage).toBeGreaterThan(0.3);
  });

  test("caps width while keeping the template aspect ratio", async () => {
    const template = await writeRgba("aspect-template.png", 40, 20, () => [0, 255, 0, 255]);
    const fabric = await writeRgba("aspect-fabric.png", 24, 24, () => [80, 120, 160, 255]);
    const image = await render(template, fabric, { maxWidth: 20 });

    expect(image.result.width).toBe(20);
    expect(image.result.height).toBe(10);
    expect(image.width / image.height).toBe(2);
  });

  test("fabric scale changes UV repeat frequency and edge UVs stay in range", async () => {
    const template = await writeRgba("repeat-template.png", 64, 16, () => [0, 255, 0, 255]);
    const fabric = await writeRgba("striped-fabric.png", 64, 32, (x) =>
      Math.floor(x / 8) % 2 === 0 ? [225, 35, 45, 255] : [35, 55, 225, 255],
    );
    const dense = await render(template, fabric, { fabricScale: 0.28 });
    const sparse = await render(template, fabric, { fabricScale: 0.95 });

    // Scale here is an image-space UV factor, not a physical measurement.
    const transitions = (image: typeof dense) => {
      let count = 0;
      let previous = rgb(image, 2, 8);
      for (let x = 3; x < image.width - 1; x++) {
        const current = rgb(image, x, 8);
        const delta = current.reduce((sum, value, i) => sum + Math.abs(value - previous[i]!), 0);
        if (delta > 45) count++;
        previous = current;
      }
      return count;
    };
    expect(transitions(dense)).toBeGreaterThan(transitions(sparse));

    for (const image of [dense, sparse]) {
      for (const x of [0, image.width - 1]) {
        const edge = rgb(image, x, 8);
        expect(edge.every((value) => Number.isFinite(value) && value >= 0 && value <= 255)).toBe(true);
        expect(edge[1]).toBeLessThan(180);
      }
    }
    const sparseLeft = rgb(sparse, 0, 8);
    const sparseRight = rgb(sparse, sparse.width - 1, 8);
    expect(sparseLeft[0]).toBeGreaterThan(sparseLeft[2]!);
    expect(sparseRight[0]).toBeGreaterThan(sparseRight[2]!);
  });
});
