import { chromium } from "@playwright/test";
import fs from "node:fs";

const BASE = "http://localhost:3009";
const OUT = "/tmp/opencode/shots6";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const report = [];

async function shot(page, name, { full = false } = {}) {
  await page.screenshot({ path: `${OUT}/${name}${full ? "-full" : ""}.png`, fullPage: full });
}

async function metrics(page) {
  return page.evaluate(() => {
    const de = document.documentElement;
    return {
      overflow: de.scrollWidth - de.clientWidth,
      h1: document.querySelector("h1")?.textContent?.trim().slice(0, 60) || null,
    };
  });
}

// Auth deep links: modal open, then fallback after close.
for (const viewport of [
  { name: "m", width: 390, height: 844 },
  { name: "d", width: 1440, height: 1000 },
]) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  for (const [path, slug] of [
    ["/login/", "login"],
    ["/register/", "register"],
    ["/forgot-password/", "forgot"],
  ]) {
    await page.goto(BASE + path, { waitUntil: "load" });
    await page.waitForTimeout(2200);
    await shot(page, `${viewport.name}-${slug}-modal`);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(700);
    const m = await metrics(page);
    report.push({ vp: viewport.name, path, state: "closed", ...m });
    await shot(page, `${viewport.name}-${slug}-fallback`);
    await shot(page, `${viewport.name}-${slug}-fallback`, { full: true });
  }
  await context.close();
}

// Public pages affected by the last polish pass.
for (const viewport of [
  { name: "m", width: 390, height: 844 },
  { name: "d", width: 1440, height: 1000 },
]) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  for (const path of [
    "/catalog/",
    "/curtain/cmxfznv1i0000ctqg12tfkn37/",
    "/projects/cmxfznv4m001sctqgl3pdz82i/",
    "/projects/category/bedroom/",
  ]) {
    const errors = [];
    const onConsole = (msg) => { if (msg.type() === "error") errors.push(msg.text().slice(0, 160)); };
    page.on("console", onConsole);
    await page.goto(BASE + path, { waitUntil: "load", timeout: 90000 });
    await page.waitForTimeout(2000);
    const m = await metrics(page);
    const slug = path.replaceAll("/", "") || "home";
    report.push({ vp: viewport.name, path, ...m, errors: errors.slice(0, 2) });
    await shot(page, `${viewport.name}-${slug}`);
    await shot(page, `${viewport.name}-${slug}`, { full: true });
    page.off("console", onConsole);
  }
  await context.close();
}

// Admin, desktop + mobile.
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
await page.goto(BASE + "/", { waitUntil: "load" });
const status = await page.evaluate(async () => {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: "admin@pardehantic.ir", password: "admin123" }),
  });
  return res.status;
});
report.push({ adminLogin: status });
for (const path of ["/admin/", "/admin/products/", "/admin/settings/"]) {
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForTimeout(3000);
  const m = await metrics(page);
  const slug = path.replaceAll("/", "") || "admin";
  report.push({ vp: "d", path, ...m });
  await shot(page, `d-${slug}`);
  await shot(page, `d-${slug}`, { full: true });
}
const state = await context.storageState();
await context.close();

const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: state });
const mp = await mobile.newPage();
await mp.goto(BASE + "/admin/", { waitUntil: "load" });
await mp.waitForTimeout(3000);
report.push({ vp: "m", path: "/admin/", ...(await metrics(mp)) });
await shot(mp, "m-admin");
await shot(mp, "m-admin", { full: true });
await browser.close();

for (const row of report) console.log(JSON.stringify(row));
