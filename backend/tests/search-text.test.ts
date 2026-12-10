import assert from "node:assert";
import { describe, it } from "node:test";
import {
  STATIC_SEARCH_PAGES,
  buildSearchTokenGroups,
  expandSearchToken,
  normalizeSearchText,
  scoreStaticSearchEntry,
  tokenizeSearchQuery,
} from "../src/lib/searchText.js";

describe("Public search text helpers", () => {
  it("unifies Arabic/Persian characters and digits", () => {
    assert.equal(normalizeSearchText("پرده‌ي كتان ۱۲۳"), "پردهی کتان 123");
    assert.equal(normalizeSearchText("VELVET"), "velvet");
  });

  it("tokenizes multi-word queries and drops stop words", () => {
    // Note: "آ" normalizes to "ا", so tokens are returned in normalized form.
    assert.deepEqual(tokenizeSearchQuery("پرده مخمل برای آشپزخانه"), ["پرده", "مخمل", "اشپزخانه"]);
    assert.deepEqual(tokenizeSearchQuery("از به"), []);
  });

  it("expands Persian synonyms to English equivalents", () => {
    const kitchen = expandSearchToken("آشپزخانه");
    assert.ok(kitchen.includes("kitchen"));
    assert.ok(kitchen.includes("اشپزخانه"));
    const velvet = expandSearchToken("velvet");
    assert.ok(velvet.includes("مخمل"));
  });

  it("builds one variant group per token", () => {
    const groups = buildSearchTokenGroups("مخمل خاکی");
    assert.equal(groups.length, 2);
    assert.ok(groups[0].includes("velvet"));
    assert.ok(groups[1].includes("خاکی"));
  });

  it("scores static pages only when every token matches", () => {
    const catalog = STATIC_SEARCH_PAGES.find((entry) => entry.id === "page-catalog");
    assert.ok(catalog);
    assert.ok(scoreStaticSearchEntry(catalog, "کاتالوگ", buildSearchTokenGroups("کاتالوگ")) > 0);
    assert.equal(scoreStaticSearchEntry(catalog, "کاتالوگ فضایی", buildSearchTokenGroups("کاتالوگ فضایی")), 0);
  });
});
