import { afterAll, describe, expect, test } from "bun:test";
import fs from "fs";
import os from "os";
import path from "path";
import {
  downloadInstagramFile,
  instagramExtensionFor,
  instagramFileBase,
} from "../src/services/instagramStories.ts";

const payload = Buffer.alloc(4096, 7);
let hits = 0;

const server = Bun.serve({
  port: 0,
  fetch(req) {
    hits++;
    const url = new URL(req.url);
    if (url.pathname === "/photo") {
      return new Response(payload, { headers: { "content-type": "image/jpeg" } });
    }
    if (url.pathname === "/clip") {
      return new Response(payload, { headers: { "content-type": "application/octet-stream" } });
    }
    return new Response("nope", { status: 404 });
  },
});

const baseUrl = `http://127.0.0.1:${server.port}`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ig-localize-"));

afterAll(() => {
  server.stop(true);
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("instagram media localization helpers", () => {
  test("extension follows media type and content type", () => {
    expect(instagramExtensionFor("video/mp4", "VIDEO")).toBe(".mp4");
    expect(instagramExtensionFor("application/octet-stream", "VIDEO")).toBe(".mp4");
    expect(instagramExtensionFor("image/png", "IMAGE")).toBe(".png");
    expect(instagramExtensionFor("image/webp; charset=binary", "IMAGE")).toBe(".webp");
    expect(instagramExtensionFor(null, "IMAGE")).toBe(".jpg");
  });

  test("file base is filesystem-safe", () => {
    expect(instagramFileBase("17912440437430839")).toBe("17912440437430839");
    expect(instagramFileBase("a/b c:d")).toBe("a_b_c_d");
    expect(instagramFileBase("")).toBe("media");
  });
});

describe("downloadInstagramFile", () => {
  test("downloads image bytes verbatim with content-type extension", async () => {
    const dest = await downloadInstagramFile({
      url: `${baseUrl}/photo`,
      dir,
      base: "12345",
      mediaType: "IMAGE",
    });
    expect(dest).toBe(path.join(dir, "12345.jpg"));
    expect(fs.statSync(dest as string).size).toBe(payload.length);
  });

  test("reuses an existing file without re-downloading", async () => {
    const before = hits;
    const dest = await downloadInstagramFile({
      url: `${baseUrl}/photo`,
      dir,
      base: "12345",
      mediaType: "IMAGE",
    });
    expect(dest).toBe(path.join(dir, "12345.jpg"));
    expect(hits).toBe(before);
  });

  test("video downloads as .mp4 regardless of content type", async () => {
    const dest = await downloadInstagramFile({
      url: `${baseUrl}/clip`,
      dir,
      base: "67890",
      mediaType: "VIDEO",
    });
    expect(dest).toBe(path.join(dir, "67890.mp4"));
    expect(fs.statSync(dest as string).size).toBe(payload.length);
  });

  test("failed download returns null and leaves no file", async () => {
    const dest = await downloadInstagramFile({
      url: `${baseUrl}/missing`,
      dir,
      base: "never",
      mediaType: "IMAGE",
    });
    expect(dest).toBeNull();
    expect(fs.existsSync(path.join(dir, "never.jpg"))).toBe(false);
  });
});
