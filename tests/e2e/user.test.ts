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

  async function getTestUserProfile(request: APIRequestContext, token: string) {
    const response = await request.get("http://localhost:3001/api/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.ok()).toBeTruthy();
    return (await response.json()) as { full_name?: string | null };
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
      const seededKey = "__antic_e2e_auth_seeded";
      if (window.sessionStorage.getItem(seededKey)) return;
      window.sessionStorage.setItem(seededKey, "true");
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

    await page.goto("http://localhost:3000/account/profile/", {
      waitUntil: "commit",
      timeout: 60000,
    });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await expect(page.getByRole("heading", { name: /پروفایل|profile/i })).toBeVisible();
    await expect(page.getByText(TEST_USER.fullName).first()).toBeVisible();
    await expect(page.getByText(TEST_USER.email)).toBeVisible();
  });

  test("update user profile", async ({ page, request }) => {
    const token = await authenticatePage(page, request);
    const profileBefore = await getTestUserProfile(request, token);
    expect(profileBefore.full_name).toBeTruthy();
    const canonicalFullName = TEST_USER.fullName;
    const updatedFullName = "کاربر تست به‌روزرسانی شده";

    try {
      if (profileBefore.full_name !== canonicalFullName) {
        const normalizeResponse = await request.patch("http://localhost:3001/api/account/profile", {
          headers: { Authorization: `Bearer ${token}` },
          data: { full_name: canonicalFullName },
        });
        expect(normalizeResponse.ok()).toBeTruthy();
      }

      await page.goto("http://localhost:3000/account/profile/", {
        waitUntil: "commit",
        timeout: 60000,
      });
      await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
      await page.getByLabel(/نام و نام خانوادگی/i).fill(updatedFullName);

      const updateResponsePromise = page.waitForResponse(
        (response) =>
          response.url().includes("/api/account/profile") &&
          response.request().method() === "PATCH",
      );
      await page.getByRole("button", { name: "ذخیره پروفایل", exact: true }).click();
      await page.getByRole("button", { name: "ذخیره", exact: true }).click();
      const updateResponse = await updateResponsePromise;
      expect(updateResponse.ok()).toBeTruthy();

      const persistedProfile = await getTestUserProfile(request, token);
      expect(persistedProfile.full_name).toBe(updatedFullName);

      await page.reload({ waitUntil: "domcontentloaded", timeout: 60000 });
      await expect(page.getByLabel(/نام و نام خانوادگی/i)).toHaveValue(updatedFullName);
    } finally {
      const restoreResponse = await request.patch("http://localhost:3001/api/account/profile", {
        headers: { Authorization: `Bearer ${token}` },
        data: { full_name: canonicalFullName },
      });
      expect(restoreResponse.ok()).toBeTruthy();
      const restoredProfile = await getTestUserProfile(request, token);
      expect(restoredProfile.full_name).toBe(canonicalFullName);
    }
  });

  test("submit consultation request as logged-in user", async ({ page, request }) => {
    await authenticatePage(page, request);

    await page.goto("http://localhost:3000/contact/", {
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

    await page.goto("http://localhost:3000/account/profile/", {
      waitUntil: "commit",
      timeout: 60000,
    });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await expect(page.getByRole("heading", { name: /پروفایل|profile/i })).toBeVisible();

    await page.getByRole("button", { name: /خروج|logout/i }).click();
    await expect(page).toHaveURL("http://localhost:3000/", { timeout: 10000 });
    const tokenAfter = await page.evaluate(() => localStorage.getItem("antic_access_token"));
    expect(tokenAfter).toBeNull();
    const sessionCookies = await page.context().cookies("http://localhost:3000");
    expect(sessionCookies.some((cookie) => cookie.name === "antic_token")).toBe(false);

    await page.goto("http://localhost:3000/account/profile/", {
      waitUntil: "commit",
      timeout: 60000,
    });
    await expect(page).toHaveURL(/\/login\/?(?:\?.*)?$/, { timeout: 10000 });
  });
});
