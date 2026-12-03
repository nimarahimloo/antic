import { test, expect, type APIRequestContext } from "@playwright/test";

const ADMIN = {
  email: "admin@antic.local",
  password: "admin123",
};

/**
 * Admin role E2E tests — authenticated administrator.
 * Verifies admin dashboard, CRUD operations, and system management.
 */
test.describe("Admin (authenticated)", () => {
  test.setTimeout(120000);

  async function loginAsAdminRequest(request: APIRequestContext) {
    const loginRes = await request.post("http://localhost:3001/api/auth/login", {
      data: { email: ADMIN.email, password: ADMIN.password },
    });
    expect(loginRes.ok()).toBeTruthy();
    const body = await loginRes.json();
    return body.token;
  }
  async function ensureTestCollection(request: APIRequestContext, token: string, slug: string) {
    const listRes = await request.get("http://localhost:3001/api/entities/Collection?limit=1", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(listRes.ok()).toBeTruthy();
    const collections = await listRes.json();
    if (Array.isArray(collections) && collections[0]?.id) {
      return { id: collections[0].id as string, created: false };
    }
    const createRes = await request.post("http://localhost:3001/api/entities/Collection", {
      headers: { Authorization: `Bearer ${token}` },
      data: { title: "E2E Test Collection", slug, description: "Disposable collection for E2E tests", active: false },
    });
    expect(createRes.ok()).toBeTruthy();
    const created = await createRes.json();
    expect(created.id).toBeTruthy();
    return { id: created.id as string, created: true };
  }

  test("login as admin via UI", async ({ page }) => {
    await page.goto("http://localhost:3000/login", {
      waitUntil: "commit",
      timeout: 60000,
    });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await expect(page.getByRole("heading", { name: /ورود به حساب/i })).toBeVisible({ timeout: 10000 });
    await page.getByLabel(/ایمیل/i).fill(ADMIN.email);
    await page.getByRole("textbox", { name: /^رمز عبور$/ }).fill(ADMIN.password);
    await page.locator("form").getByRole("button", { name: "ورود", exact: true }).click();

    // Cookie + hard navigation should land on admin
    await expect(page).toHaveURL(/\/admin/i, { timeout: 15000 });
    const token = await page.evaluate(() => localStorage.getItem("antic_access_token"));
    expect(token).toBeTruthy();
  });

  test("view admin dashboard via URL token", async ({ page }) => {
    const loginRes = await page.request.post("http://localhost:3001/api/auth/login", {
      data: { email: ADMIN.email, password: ADMIN.password },
    });
    const token = (await loginRes.json()).token;

    await page.goto(`http://localhost:3000/admin?access_token=${token}`, {
      waitUntil: "commit",
      timeout: 60000,
    });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await expect(page.getByRole("heading", { name: /داشبورد|dashboard|مدیریت/i })).toBeVisible();
  });

  test("entity editor provides accessible field validation and modal focus behavior", async ({ page }) => {
    const loginRes = await page.request.post("http://localhost:3001/api/auth/login", {
      data: { email: ADMIN.email, password: ADMIN.password },
    });
    const token = (await loginRes.json()).token;

    await page.goto(`http://localhost:3000/admin/categories?access_token=${token}`, {
      waitUntil: "commit",
      timeout: 60000,
    });
    await expect(page.getByRole("heading", { name: "دسته‌بندی" })).toBeVisible();
    await expect(page.getByRole("searchbox", { name: "جستجو در دسته‌بندی" })).toBeVisible();
    await expect(page.getByRole("note")).toContainText("حداکثر ۵۰۰ مورد");

    const addButton = page.getByRole("button", { name: "افزودن", exact: true });
    await addButton.click();
    const dialog = page.getByRole("dialog", { name: "افزودن دسته‌بندی" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "افزودن دسته‌بندی" })).toBeFocused();
    await expect(dialog.getByRole("checkbox", { name: "کاتالوگ دارد" })).toBeVisible();

    const nameInput = dialog.getByRole("textbox", { name: "نام دسته" });
    await expect(nameInput).toHaveAttribute("required", "");
    await dialog.getByRole("button", { name: "ثبت" }).click();
    await expect(nameInput).toHaveAttribute("aria-invalid", "true");
    const describedBy = await nameInput.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    await expect(dialog.locator(`[id="${describedBy}"]`)).toHaveText("تکمیل این فیلد الزامی است.");
    await expect(dialog.getByRole("alert").first()).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(addButton).toBeFocused();
  });

  test("entity load errors are not presented as an empty result set", async ({ page }) => {
    await page.route("**/api/entities/CurtainCategory**", async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ message: "خطای موقت آزمون" }),
        });
      } else {
        await route.continue();
      }
    });

    const loginRes = await page.request.post("http://localhost:3001/api/auth/login", {
      data: { email: ADMIN.email, password: ADMIN.password },
    });
    const token = (await loginRes.json()).token;
    await page.goto(`http://localhost:3000/admin/categories?access_token=${token}`, {
      waitUntil: "commit",
      timeout: 60000,
    });

    await expect(page.getByRole("alert").first()).toBeVisible();
    await expect(page.getByText("بارگذاری اطلاعات ناموفق بود. برای تلاش دوباره از پیام خطای بالا استفاده کنید.")).toBeVisible();
    await expect(page.getByText("هنوز موردی ثبت نشده است.")).toHaveCount(0);
  });

  test("malformed entity lists are not treated as empty and block creation", async ({ page }) => {
    await page.route("**/api/entities/CurtainCategory**", async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ unexpected: "shape" }),
        });
      } else {
        await route.continue();
      }
    });

    const loginRes = await page.request.post("http://localhost:3001/api/auth/login", {
      data: { email: ADMIN.email, password: ADMIN.password },
    });
    const token = (await loginRes.json()).token;
    await page.goto(`http://localhost:3000/admin/categories?access_token=${token}`, {
      waitUntil: "commit",
      timeout: 60000,
    });

    await expect(page.getByRole("alert").first()).toContainText("پاسخ فهرست معتبر نیست");
    await expect(page.getByText("هنوز موردی ثبت نشده است.")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "افزودن", exact: true })).toBeDisabled();
  });

  test("manage curtain categories via API", async ({ request }) => {
    const token = await loginAsAdminRequest(request);
    const ts = Date.now();
    const slug = `e2e-test-category-${ts}`;

    const listRes = await request.get("http://localhost:3001/api/entities/CurtainCategory?limit=10", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(listRes.ok()).toBeTruthy();
    const categories = await listRes.json();
    expect(Array.isArray(categories)).toBeTruthy();

    const collection = await ensureTestCollection(request, token, `e2e-test-collection-category-${ts}`);
    const createRes = await request.post("http://localhost:3001/api/entities/CurtainCategory", {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        name: "دسته تستی E2E",
        slug: slug,
        description: "برای تست خودکار",
        collectionIds: [collection.id],
      },
    });
    expect(createRes.ok()).toBeTruthy();
    const created = await createRes.json();
    expect(created.slug).toBe(slug);

    const deleteRes = await request.delete(
      `http://localhost:3001/api/entities/CurtainCategory/${created.id}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    expect(deleteRes.ok()).toBeTruthy();
    if (collection.created) {
      const collectionDeleteRes = await request.delete(
        `http://localhost:3001/api/entities/Collection/${collection.id}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      expect(collectionDeleteRes.ok()).toBeTruthy();
    }
  });

  test("manage products via API", async ({ request }) => {
    const token = await loginAsAdminRequest(request);
    const ts = Date.now();
    const slug = `e2e-test-product-${ts}`;

    const listRes = await request.get("http://localhost:3001/api/catalog/products?limit=10", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(listRes.ok()).toBeTruthy();

    const collection = await ensureTestCollection(request, token, `e2e-test-collection-product-${ts}`);
    const createRes = await request.post("http://localhost:3001/api/catalog/admin/products", {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        name: "محصول تستی E2E",
        slug: slug,
        visible: true,
        collectionIds: [collection.id],
      },
    });
    expect(createRes.ok()).toBeTruthy();
    const created = await createRes.json();
    expect(created.slug).toBe(slug);

    const deleteRes = await request.delete(
      `http://localhost:3001/api/catalog/admin/products/${created.id}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    expect(deleteRes.ok()).toBeTruthy();
    if (collection.created) {
      const collectionDeleteRes = await request.delete(
        `http://localhost:3001/api/entities/Collection/${collection.id}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      expect(collectionDeleteRes.ok()).toBeTruthy();
    }
  });

  test("view consultation requests via API", async ({ request }) => {
    const token = await loginAsAdminRequest(request);

    const res = await request.get("http://localhost:3001/api/entities/ConsultationRequest", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.ok()).toBeTruthy();
    const data = await res.json();
    expect(Array.isArray(data)).toBeTruthy();
  });

  test("access admin settings via API", async ({ request }) => {
    const token = await loginAsAdminRequest(request);

    const res = await request.get("http://localhost:3001/api/entities/SiteSetting", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.ok()).toBeTruthy();
  });

  test("admin logout clears session", async ({ page }) => {
    const loginRes = await page.request.post("http://localhost:3001/api/auth/login", {
      data: { email: ADMIN.email, password: ADMIN.password },
    });
    const token = (await loginRes.json()).token;

    await page.goto(`http://localhost:3000/admin?access_token=${token}`, {
      waitUntil: "commit",
      timeout: 60000,
    });
    await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
    await expect(page.getByRole("heading", { name: /داشبورد|dashboard|مدیریت/i })).toBeVisible();

    await page.getByRole("button", { name: /خروج|logout/i }).click();
    await expect(page).toHaveURL("http://localhost:3000/", { timeout: 10000 });
    const tokenAfter = await page.evaluate(() => localStorage.getItem("antic_access_token"));
    expect(tokenAfter).toBeNull();
  });
});


test("bulk upload keeps per-item results and retries only unresolved items", async ({ page }) => {
  test.setTimeout(120000);
  const loginRes = await page.request.post("http://localhost:3001/api/auth/login", {
    data: { email: ADMIN.email, password: ADMIN.password },
  });
  expect(loginRes.ok()).toBeTruthy();
  const token = (await loginRes.json()).token as string;
  await page.context().addCookies([{ name: "antic_token", value: token, url: "http://localhost:3000" }]);
  await page.addInitScript((accessToken: string) => {
    localStorage.setItem("antic_access_token", accessToken);
  }, token);

  let uploadCount = 0;
  const storedModels: Array<Record<string, unknown>> = [];
  const createAttempts: Record<string, number> = {};
  await page.route("**/api/entities/CurtainCategory**", async (route) => {
    await route.fulfill({
      json: [{ id: "category-1", name: "دستهٔ تستی", slug: "bulk-test", order: 1, subcategories: [], in_catalog: true }],
    });
  });
  await page.route("**/api/media", async (route) => {
    uploadCount += 1;
    await route.fulfill({ json: { media: { url: "/images/placeholder.svg" } } });
  });
  await page.route("**/api/entities/CurtainModel**", async (route) => {
    const request = route.request();
    if (request.method() === "GET") {
      const filter = JSON.parse(new URL(request.url()).searchParams.get("filter") || "{}");
      if (filter.code === "CODE-D") {
        await route.fulfill({ json: { unexpected: "shape" } });
        return;
      }
      const rows = storedModels.filter(
        (model) => model.code === filter.code && model.category_slug === filter.category_slug,
      );
      await route.fulfill({ json: rows });
      return;
    }

    const record = request.postDataJSON() as Record<string, unknown>;
    const code = String(record.code);
    createAttempts[code] = (createAttempts[code] || 0) + 1;
    if (code === "CODE-B" && createAttempts[code] === 1) {
      await route.fulfill({ status: 503, json: { error: "temporary test failure" } });
      return;
    }

    const saved = { ...record, id: `model-${code}` };
    storedModels.push(saved);
    if (code === "CODE-C" && createAttempts[code] === 1) {
      await route.fulfill({ status: 503, json: { error: "response lost after commit" } });
      return;
    }
    await route.fulfill({ status: 201, json: saved });
  });

  await page.goto("http://localhost:3000/admin/bulk-upload", { waitUntil: "domcontentloaded", timeout: 60000 });
  await expect(page.getByRole("heading", { name: "بارگذاری گروهی پارچه" })).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles([
    { name: "first.jpg", mimeType: "image/jpeg", buffer: Buffer.from("first image") },
    { name: "second.jpg", mimeType: "image/jpeg", buffer: Buffer.from("second image") },
    { name: "third.jpg", mimeType: "image/jpeg", buffer: Buffer.from("third image") },
    { name: "fourth.jpg", mimeType: "image/jpeg", buffer: Buffer.from("fourth image") },
  ]);
  const codes = page.locator('input[placeholder="کد"]:visible');
  await expect(codes).toHaveCount(4);
  await codes.nth(0).fill("CODE-A");
  await codes.nth(1).fill("CODE-B");
  await codes.nth(2).fill("CODE-C");
  await codes.nth(3).fill("CODE-D");

  await page.getByRole("button", { name: /ثبت گروهی 4 پارچه/ }).click();
  const confirmDialog = page.getByRole("alertdialog");
  await expect(confirmDialog).toHaveAccessibleName("ثبت گروهی پارچه‌های کاتالوگ");
  await expect(confirmDialog).toHaveAccessibleDescription(/آیا مطمئن هستید/);
  await confirmDialog.getByRole("button", { name: "ثبت گروهی" }).click();
  await expect(page.getByText("موفق: ثبت شد یا رکورد یکسان از قبل موجود بود.")).toHaveCount(2);
  await expect(page.getByText("ناموفق: این قلم ثبت نشد و برای retry نگه داشته شده است.")).toHaveCount(2);

  await page.getByRole("button", { name: /تلاش مجدد/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "ثبت گروهی" }).click();
  await expect(page.getByText("موفق: ثبت شد یا رکورد یکسان از قبل موجود بود.")).toHaveCount(3);
  await expect(page.getByText("ناموفق: این قلم ثبت نشد و برای retry نگه داشته شده است.")).toHaveCount(1);
  expect(createAttempts["CODE-A"]).toBe(1);
  expect(createAttempts["CODE-B"]).toBe(2);
  expect(createAttempts["CODE-C"]).toBe(1);
  expect(createAttempts["CODE-D"] || 0).toBe(0);
  expect(storedModels).toHaveLength(3);
  expect(uploadCount).toBe(4);
});

test("admin forms and request details fit narrow mobile and tablet viewports", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("antic_access_token", "responsive-test-token"));
  await page.route("**/api/auth/me", async (route) => {
    await route.fulfill({ json: { id: "responsive-admin", fullName: "Admin Test", role: "admin" } });
  });
  await page.route("**/api/app/public-settings", async (route) => {
    await route.fulfill({ json: { public_settings: {} } });
  });
  await page.route("**/api/entities/CurtainCategory**", async (route) => {
    await route.fulfill({
      json: [{ id: "responsive-category", name: "دسته آزمایشی", slug: "responsive-category", subcategories: [] }],
    });
  });
  await page.route("**/api/entities/Collection**", async (route) => {
    await route.fulfill({ json: [] });
  });
  await page.route("**/api/media**", async (route) => {
    await route.fulfill({ json: { items: [], total: 0 } });
  });
  await page.route("**/api/entities/ConsultationRequest**", async (route) => {
    await route.fulfill({
      json: [{
        id: "responsive-request",
        name: "درخواست آزمایشی برای بررسی نمایش موبایل",
        phone: "+989120000000",
        reference: "صفحهٔ محصول",
        space_type: "اتاق نشیمن",
        message: "توضیحی طولانی برای اطمینان از نمایش کامل بدون hover و بدون سرریز. ".repeat(5),
        created_date: "2026-12-02T12:00:00.000Z",
        status: "new",
      }],
    });
  });

  for (const viewport of [{ width: 320, height: 720 }, { width: 390, height: 844 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport);
    await page.goto("http://localhost:3000/admin/categories", {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await expect(page.getByRole("heading", { name: "دسته‌بندی" })).toBeVisible();
    const listEntry = viewport.width < 768
      ? page.locator("article").filter({ hasText: "دسته آزمایشی" }).first()
      : page.locator("table tr").filter({ hasText: "دسته آزمایشی" }).first();
    await expect(listEntry).toBeVisible();
    await page.getByRole("button", { name: "افزودن", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "افزودن دسته‌بندی" });
    await expect(dialog).toBeVisible();
    const bounds = await dialog.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width + 1);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await page.goto("http://localhost:3000/admin/requests", {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await expect(page.locator('[aria-label="فهرست درخواست‌ها"]').getByText("توضیحی طولانی برای اطمینان از نمایش کامل بدون hover و بدون سرریز.", { exact: false })).toBeVisible();
    const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(hasHorizontalOverflow).toBeFalsy();
  }
});
