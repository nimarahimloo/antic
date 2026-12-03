import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { checkNextStaticAssets, extractNextStaticAssetUrls } from "../../scripts/check-next-static-assets.mjs";

const server = createServer((request, response) => {
  if (request.url === "/") {
    response.writeHead(200, { "content-type": "text/html" });
    response.end('<html><link rel="stylesheet" href="/_next/static/chunks/site.css"><script src="/_next/static/chunks/site.js"></script></html>');
    return;
  }
  if (request.url === "/login") {
    response.writeHead(200, { "content-type": "text/html" });
    response.end('<html><script>self.__next="/_next/static/chunks/login.js"</script></html>');
    return;
  }
  if (request.url?.startsWith("/_next/static/") && request.url !== "/_next/static/chunks/missing.js") {
    response.writeHead(200, { "content-type": request.url.endsWith(".css") ? "text/css" : "text/javascript" });
    response.end("asset contents");
    return;
  }
  response.writeHead(404, { "content-type": "text/plain" });
  response.end("not found");
});

server.listen(0, "127.0.0.1");
await new Promise<void>((resolve) => server.once("listening", resolve));
after(() => server.close());

const address = server.address();
assert.ok(address && typeof address === "object");
const baseUrl = `http://127.0.0.1:${address.port}`;

describe("Next.js static asset smoke check", () => {
  it("extracts quoted, absolute, and escaped static asset references", () => {
    const urls = extractNextStaticAssetUrls(
      '<script src="/_next/static/chunks/a.js"></script> https://cdn.example.test/_next/static/chunks/b.js \\/_next\\/static\\/chunks\\/c.js',
      baseUrl,
    );
    assert.deepEqual(urls.sort(), [
      `${baseUrl}/_next/static/chunks/a.js`,
      "https://cdn.example.test/_next/static/chunks/b.js",
      `${baseUrl}/_next/static/chunks/c.js`,
    ].sort());
  });

  it("downloads assets referenced across representative routes", async () => {
    const result = await checkNextStaticAssets(baseUrl, ["/", "/login"]);
    assert.deepEqual(result, { pageCount: 2, assetCount: 3 });
  });

  it("fails if a chunk reference returns 404", async () => {
    const missingServer = createServer((request, response) => {
      if (request.url === "/") {
        response.writeHead(200, { "content-type": "text/html" });
        response.end('<script src="/_next/static/chunks/missing.js"></script>');
        return;
      }
      response.writeHead(404);
      response.end("not found");
    });
    missingServer.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => missingServer.once("listening", resolve));
    const missingAddress = missingServer.address();
    assert.ok(missingAddress && typeof missingAddress === "object");

    try {
      await assert.rejects(
        checkNextStaticAssets(`http://127.0.0.1:${missingAddress.port}`, ["/"]),
        /returned HTTP 404/,
      );
    } finally {
      await new Promise<void>((resolve, reject) => {
        missingServer.close((error) => error ? reject(error) : resolve());
      });
    }
  });
});
