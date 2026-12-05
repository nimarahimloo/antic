import { test, expect } from "@playwright/test";

/**
 * Guest role E2E tests — unauthenticated user.
 */
test.describe("Guest (unauthenticated)", () => {
  test.setTimeout(120000);

  test("homepage loads and shows curtain categories", async ({ page }) => {
    await page.goto("http://localhost:3000/", { waitUntil: "commit", timeout: 60000 });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await expect(page).toHaveTitle(/پرده آنتیک/);
    await page.waitForTimeout(3000);
    await expect(
      page.getByRole("link", { name: /شید|رومن|پلیسه|زبرا|رول/i }).first()
    ).toBeVisible({ timeout: 10000 });
  });

  test("browse curtain catalog categories", async ({ page }) => {
    await page.goto("http://localhost:3000/catalog/", { waitUntil: "commit", timeout: 60000 });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await page.waitForTimeout(3000);
    const categoryLinks = page.getByRole("link", {
      name: /شید|رومن|پلیسه|ترک پنل|كركره|زبرا|حریر|مخمل|کتان|تور/i,
    });
    await expect(categoryLinks.first()).toBeVisible({ timeout: 10000 });
  });

  test("navigate to a curtain category and show its selected content", async ({ page }) => {
    await page.goto("http://localhost:3000/catalog/", { waitUntil: "commit", timeout: 60000 });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await page.waitForTimeout(3000);
    const firstCategory = page.getByRole("link", { name: /شید|رومن|پلیسه|زبرا|رول/i }).first();
    await expect(firstCategory).toBeVisible({ timeout: 10000 });
    const href = await firstCategory.getAttribute("href");
    expect(href).toBeTruthy();
    const expectedDestination = new URL(href!, page.url());
    const expectedCategory = expectedDestination.searchParams.get("category");
    expect(expectedDestination.pathname).toBe("/catalog/");
    expect(expectedCategory).toBeTruthy();

    await firstCategory.click();
    await expect(page).toHaveURL(expectedDestination.toString());
    await expect.poll(() => new URL(page.url()).searchParams.get("category")).toBe(expectedCategory);
    await expect(page.getByText("انتخاب شده", { exact: true })).toBeVisible({ timeout: 10000 });
  });

  test("browse shop accessories categories", async ({ page }) => {
    await page.goto("http://localhost:3000/shop", { waitUntil: "commit", timeout: 60000 });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await expect(page.getByRole("heading", { name: /محصولات|فروشگاه|اکسسوری/i }).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("contact page is accessible", async ({ page }) => {
    await page.goto("http://localhost:3000/contact", { waitUntil: "commit", timeout: 60000 });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await expect(page.getByRole("heading", { name: /تماس|مشاوره/i }).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("login page is accessible", async ({ page }) => {
    await page.goto("http://localhost:3000/login/", { waitUntil: "commit", timeout: 60000 });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await expect(page.getByRole("heading", { name: /ورود به حساب/i })).toBeVisible({ timeout: 30000 });
    await expect(page.getByLabel(/ایمیل/i)).toBeVisible();
    await expect(page.getByRole("textbox", { name: /^رمز عبور$/ })).toBeVisible();
    await expect(page.locator("form").getByRole("button", { name: "ورود", exact: true })).toBeVisible();
  });

  test("register page is accessible", async ({ page }) => {
    await page.goto("http://localhost:3000/register/", { waitUntil: "commit", timeout: 60000 });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await expect(page.getByRole("heading", { name: /ایجاد حساب کاربری/i })).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByLabel(/نام و نام خانوادگی|full name/i)).toBeVisible();
    await expect(page.getByLabel(/ایمیل/i)).toBeVisible();
    await expect(page.getByRole("textbox", { name: /^رمز عبور$/ })).toBeVisible();
    await expect(page.locator("form").getByRole("button", { name: "ایجاد حساب", exact: true })).toBeVisible();
  });

  test("guest cannot access admin dashboard", async ({ page }) => {
    await page.goto("http://localhost:3000/admin/", { waitUntil: "commit", timeout: 60000 });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await expect(page).toHaveURL(new RegExp("/login", "i"), { timeout: 10000 });
    await expect(page.getByRole("heading", { name: /ورود به حساب/i })).toBeVisible({ timeout: 30000 });
  });

  test("guest cannot access account pages", async ({ page }) => {
    await page.goto("http://localhost:3000/account/profile/", {
      waitUntil: "commit",
      timeout: 60000,
    });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await expect(page).toHaveURL(new RegExp("/login", "i"), { timeout: 10000 });
    await expect(page.getByRole("heading", { name: /ورود به حساب/i })).toBeVisible({ timeout: 30000 });
  });

  test("forgot password page is accessible", async ({ page }) => {
    await page.goto("http://localhost:3000/forgot-password", {
      waitUntil: "commit",
      timeout: 60000,
    });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await expect(page.getByRole("heading", { name: /بازیابی رمز عبور/i })).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByLabel(/آدرس ایمیل/i)).toBeVisible();
  });
});
