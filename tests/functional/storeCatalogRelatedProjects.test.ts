import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getCategoryProjects, searchProducts } from "../../src/rest/store-catalog.ts";

describe("getCategoryProjects", () => {
  it("normalizes camelCase API fields while preserving snake_case fields", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          projects: [
            {
              id: "camel-project",
              title: "Camel project",
              coverImage: "/uploads/camel-cover.webp",
              categorySlug: "curtains",
              subcategory: "living-room",
            },
            {
              id: "snake-project",
              title: "Snake project",
              cover_image: "/uploads/snake-cover.webp",
              category_slug: "curtains",
              subcategory: "bedroom",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    try {
      const projects = await getCategoryProjects("curtains");

      assert.equal(projects[0].cover_image, "/uploads/camel-cover.webp");
      assert.equal(projects[0].category_slug, "curtains");
      assert.equal(projects[1].cover_image, "/uploads/snake-cover.webp");
      assert.equal(projects[1].category_slug, "curtains");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("includes the shop category in its API query string and never forwards a curtain category", async () => {
    const originalFetch = globalThis.fetch;
    const requestedUrls: string[] = [];
    globalThis.fetch = async (input) => {
      requestedUrls.push(String(input));
      return new Response(JSON.stringify({ products: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    try {
      await searchProducts({ categoryId: "accessories" });
      const productsUrl = new URL(requestedUrls[0], "http://localhost");
      assert.equal(productsUrl.searchParams.get("categoryId"), "accessories");
      // Accessories (ShopCategory/Product) must stay separate from the
      // curtain catalog domain — no cross-domain filter param may be sent.
      assert.equal(productsUrl.searchParams.has("curtainCategorySlug"), false);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("requests projects for the selected category and subcategory", async () => {
    const originalFetch = globalThis.fetch;
    let requestedUrl = "";
    globalThis.fetch = async (input) => {
      requestedUrl = String(input);
      return new Response(JSON.stringify({ projects: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    try {
      await getCategoryProjects("roller-shades", "blackout", 12);
      const url = new URL(requestedUrl, "http://localhost");
      assert.equal(url.pathname, "/api/entities/CurtainCategory/roller-shades/projects");
      assert.equal(url.searchParams.get("subcategory"), "blackout");
      assert.equal(url.searchParams.get("limit"), "12");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
