import assert from "node:assert";
import { describe, it } from "node:test";
import { extractConsultNeeds } from "../src/lib/consultant.js";

describe("Customer consultant needs extraction", () => {
  it("detects room and light preference", () => {
    const needs = extractConsultNeeds("برای نشیمن پرده روشن و دلباز میخوام", []);
    assert.equal(needs.room, "نشیمن");
    assert.equal(needs.light, "bright");
  });

  it("lets the most recent refinement win (روشن‌تر after تاریک)", () => {
    const needs = extractConsultNeeds("اتاق خواب تاریک میخوام ولی روشن‌تر باشه بهتره", []);
    assert.equal(needs.room, "اتاق خواب");
    assert.equal(needs.light, "bright");
  });

  it("lets the most recent room win when the customer switches space", () => {
    const needs = extractConsultNeeds("نشیمن رو دارم حالا برای آشپزخانه میخوام", []);
    assert.equal(needs.room, "آشپزخانه");
  });

  it("infers light control from a named mechanism", () => {
    const needs = extractConsultNeeds("یه زبرا میخوام", ["zebra"]);
    assert.equal(needs.light, "control");
    assert.equal(needs.mechanismNamed, true);
  });

  it("detects style and colors", () => {
    const needs = extractConsultNeeds("پرده کرم مدرن برای پذیرایی", []);
    assert.equal(needs.room, "نشیمن");
    assert.equal(needs.style, "modern");
    assert.deepEqual(needs.colors, ["کرم"]);
  });

  it("returns empty needs for a vague message", () => {
    const needs = extractConsultNeeds("سلام پرده میخوام", []);
    assert.equal(needs.room, null);
    assert.equal(needs.light, null);
    assert.equal(needs.style, null);
  });
});
