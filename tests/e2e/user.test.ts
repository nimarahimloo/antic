import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

const TEST_USER = {
  email: "user@antic.local",
  password: "user123",
  fullName: "کاربر تست",
};

/**
 * User role E2E tests — authenticated regular user.
 * Verifies user-specific functionality after registration and login.
 * Uses a pre-seeded test user to avoid rate-limiter issues during repeated test runs.
 */
test.describe("User (authenticated)", () => {
  test.setTimeout(120000);

  async function loginAsTestUser(request: APIRequestContext) {
    const loginRes = await request.post("http://localhost:3001/api/auth/login", {
      data: { email: TEST_USER.email, password: TEST_USER.password },
    });
    expect(loginRes.ok()).toBeTruthy();
    const body = await loginRes.json();
    return body.token;
  }

  async function authenticatePage(page: Page, request: APIRequestContext) {
    const token = await loginAsTestUser(request);
    await page.context().addCookies([
      {
        name: "antic_token",
        value: token,
        url: "http://localhost:3000",
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
    await page.addInitScript((authToken) => {
      window.localStorage.setItem("antic_access_token", authToken);
    }, token);
    return token;
  }

  test("login with test user credentials via API", async ({ request }) => {
    const token = await loginAsTestUser(request);
    expect(token).toBeTruthy();
  });

  test("view user profile page after login", async ({ page, request }) => {
    await authenticatePage(page, request);

    await page.goto("http://localhost:3000/account/profile", {
      waitUntil: "commit",
      timeout: 60000,
    });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await expect(page.getByRole("heading", { name: /پروفایل|profile/i })).toBeVisible();
    await expect(page.getByText(TEST_USER.fullName).first()).toBeVisible();
    await expect(page.getByText(TEST_USER.email)).toBeVisible();
  });

  test("update user profile", async ({ page, request }) => {
    await authenticatePage(page, request);

    await page.goto("http://localhost:3000/account/profile", {
      waitUntil: "commit",
      timeout: 60000,
    });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await page.locator('input[required]').first().fill("کاربر تست به‌روزرسانی شده");
    await page.getByRole("button", { name: /ذخیر|save/i }).click();
    await page.getByRole("button", { name: "ذخیره", exact: true }).click();
    await expect(page.getByText(/پروفایل با موفقیت به‌روزرسانی شد/i)).toBeVisible({
      timeout: 10000,
    });
  });

  test("submit consultation request as logged-in user", async ({ page, request }) => {
    await authenticatePage(page, request);

    await page.goto("http://localhost:3000/contact", {
      waitUntil: "commit",
      timeout: 60000,
    });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await page.getByPlaceholder(/مثال: سارا محمدی/i).fill("تست کاربر");
    await page.getByPlaceholder(/۰۹۱۲…/i).fill("09120000001");
    await page.getByLabel(/پیام/i).fill("پیام تستی از کاربر لاگین شده");
    await page.getByRole("button", { name: /ارسال|send/i }).click();
    await expect(
      page.getByText(/ارسال شد|موفق|success|ثبت شد|درخواست شما ثبت شد/i)
    ).toBeVisible({ timeout: 10000 });
  });

  test("regular user is denied admin API access", async ({ request }) => {
    const token = await loginAsTestUser(request);
    const response = await request.get("http://localhost:3001/api/render/stats", {
      headers: { Authorization: `Bearer ${token}` },
    });
    // Proxy only checks that a session exists; role authorization must be enforced by the API.
    expect(response.status()).toBe(403);
  });

  test("logout clears session", async ({ page, request }) => {
    await authenticatePage(page, request);

    await page.goto("http://localhost:3000/account/profile", {
      waitUntil: "commit",
      timeout: 60000,
    });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await expect(page.getByRole("heading", { name: /پروفایل|profile/i })).toBeVisible();

    await page.getByRole("button", { name: /خروج|logout/i }).click();
    await expect(page).toHaveURL(/\/(|login)/i, { timeout: 10000 });
    const tokenAfter = await page.evaluate(() => localStorage.getItem("antic_access_token"));
    expect(tokenAfter).toBeNull();
    const sessionCookies = await page.context().cookies("http://localhost:3000");
    expect(sessionCookies.some((cookie) => cookie.name === "antic_token")).toBe(false);

    await page.goto("http://localhost:3000/account/profile", {
      waitUntil: "commit",
      timeout: 60000,
    });
    await expect(page).toHaveURL(/\/login(?:\?.*)?$/, { timeout: 10000 });
  });
});
