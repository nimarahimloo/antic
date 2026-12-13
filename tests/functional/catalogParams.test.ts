/**
 * Functional tests — catalog URL query-state helpers
 * Run: bun test tests/functional/catalogParams.test.ts
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  catalogHref,
  catalogTotalPages,
  parseCatalogQuery,
  pathWithCatalogQuery,
  withCatalogQuery,
} from "../../src/lib/catalogParams.ts";

const sp = (qs: string) => new URLSearchParams(qs);

describe("parseCatalogQuery", () => {
  it("defaults empty query", () => {
    const state = parseCatalogQuery(sp(""));
    assert.equal(state.category, "");
    assert.equal(state.sort, "new");
    assert.equal(state.page, 1);
    assert.equal(state.size, 24);
  });

  it("parses and clamps page/size/sort", () => {
    const state = parseCatalogQuery(sp("category=roman&q=ANT&page=abc&size=10&sort=nope"));
    assert.equal(state.category, "roman");
    assert.equal(state.q, "ANT");
    assert.equal(state.page, 1);
    assert.equal(state.size, 24);
    assert.equal(state.sort, "new");
    assert.equal(parseCatalogQuery(sp("page=3&size=48&sort=code-asc")).page, 3);
    assert.equal(parseCatalogQuery(sp("page=3&size=48&sort=code-asc")).size, 48);
    assert.equal(parseCatalogQuery(sp("sort=code-asc")).sort, "code-asc");
  });

  it("accepts a Next searchParams record", () => {
    const state = parseCatalogQuery({ category: "silk", page: "2" });
    assert.equal(state.category, "silk");
    assert.equal(state.page, 2);
  });
});

describe("withCatalogQuery / catalogHref", () => {
  it("changing category drops subcategory, page and model", () => {
    const href = catalogHref(sp("category=roman&subcategory=fold&page=3&model=m1"), {
      category: "silk",
    });
    assert.equal(href, "/catalog/?category=silk");
  });

  it("search resets page but keeps category", () => {
    const href = catalogHref(sp("category=roman&page=4"), { q: "ANT-RMN" });
    assert.equal(href, "/catalog/?category=roman&q=ANT-RMN");
  });

  it("default values are omitted from the URL", () => {
    assert.equal(catalogHref(sp("category=roman&page=3&size=48"), { page: 1, size: 24 }), "/catalog/?category=roman");
    assert.equal(catalogHref(sp(""), {}), "/catalog/");
  });

  it("clearing category also clears subcategory", () => {
    const href = catalogHref(sp("category=roman&subcategory=fold"), { category: null });
    assert.equal(href, "/catalog/");
  });

  it("opening a model keeps the rest of the view", () => {
    const href = catalogHref(sp("category=roman&page=2"), { model: "m9" });
    assert.equal(href, "/catalog/?category=roman&page=2&model=m9");
  });

  it("dedicated pages keep their pathname", () => {
    const href = pathWithCatalogQuery("/catalog/roman", sp("page=2"), { page: 3 });
    assert.equal(href, "/catalog/roman/?page=3");
  });
});

describe("catalogTotalPages", () => {
  it("rounds up and never returns zero", () => {
    assert.equal(catalogTotalPages(500, 24), 21);
    assert.equal(catalogTotalPages(0, 24), 1);
    assert.equal(catalogTotalPages(24, 24), 1);
  });
});

describe("withCatalogQuery integration", () => {
  it("round-trips through URLSearchParams", () => {
    const params = withCatalogQuery(sp(""), { category: "zebra", q: "زبرا", sort: "name", size: 96, page: 2 });
    const state = parseCatalogQuery(params);
    assert.equal(state.category, "zebra");
    assert.equal(state.q, "زبرا");
    assert.equal(state.sort, "name");
    assert.equal(state.size, 96);
    assert.equal(state.page, 2);
  });
});
