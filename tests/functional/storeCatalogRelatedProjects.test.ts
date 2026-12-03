import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getCategoryProjects } from "../../src/rest/store-catalog.ts";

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
});
