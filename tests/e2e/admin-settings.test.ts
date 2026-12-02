import { test, expect, type Page } from "@playwright/test";

const ADMIN = {
  email: "admin@antic.local",
  password: "admin123",
};

async function loginAsAdmin(page: Page) {
  const login = await page.request.post("http://localhost:3001/api/auth/login", {
    data: ADMIN,
  });
  expect(login.ok()).toBeTruthy();
  const { token } = (await login.json()) as { token: string };
  expect(token).toBeTruthy();
  await page.context().addCookies([
    { name: "antic_token", value: token, url: "http://localhost:3000" },
  ]);
  return token;
}

async function mockFailedMalformedThenEmptyList(page: Page, entityName: string) {
  let listCalls = 0;
  let createCalls = 0;

  await page.route(`**/api/entities/${entityName}**`, async (route) => {
    const method = route.request().method();
    if (method === "GET") {
      listCalls += 1;
      if (listCalls === 1) {
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "temporary failure" }),
        });
      } else if (listCalls === 2) {
        // A successful but malformed body is not an explicit no-record result.
        await route.fulfill({ status: 200, json: { items: "not-a-list" } });
      } else if (listCalls === 3) {
        // A row without an ID is also not proof that no record exists.
        await route.fulfill({ status: 200, json: [{}] });
      } else {
        await route.fulfill({ status: 200, json: [] });
      }
      return;
    }

    if (method === "POST") {
      createCalls += 1;
      await route.fulfill({ status: 201, json: { id: "mock-created-setting" } });
      return;
    }

    await route.continue();
  });

  return {
    listCalls: () => listCalls,
    createCalls: () => createCalls,
  };
}

test.describe("Admin settings initial-load recovery", () => {
  test.setTimeout(120000);

  test("site settings block create on failed or invalid loads until an explicit empty list is retried", async ({ page }) => {
    const token = await loginAsAdmin(page);
    const mock = await mockFailedMalformedThenEmptyList(page, "SiteSetting");
    await page.goto(`/admin/settings?access_token=${encodeURIComponent(token)}`);

    const save = page.getByRole("button", { name: "ذخیره تنظیمات ظاهری" });
    const retry = page.getByRole("button", { name: "تلاش دوباره برای بارگذاری" });

    await expect(retry).toBeVisible();
    await expect(save).toBeDisabled();
    expect(mock.createCalls()).toBe(0);

    await retry.click();
    await expect.poll(mock.listCalls).toBe(2);
    await expect(retry).toBeVisible();
    await expect(save).toBeDisabled();
    expect(mock.createCalls()).toBe(0);

    await retry.click();
    await expect.poll(mock.listCalls).toBe(3);
    await expect(retry).toBeVisible();
    await expect(save).toBeDisabled();
    expect(mock.createCalls()).toBe(0);

    await retry.click();
    await expect.poll(mock.listCalls).toBe(4);
    await expect(retry).toBeHidden();
    await expect(save).toBeEnabled();

    await save.click();
    await page.getByRole("button", { name: "ذخیره", exact: true }).click();
    await expect.poll(mock.createCalls).toBe(1);
  });

  test("window settings block create on failed or invalid loads until an explicit empty list is retried", async ({ page }) => {
    const token = await loginAsAdmin(page);
    const mock = await mockFailedMalformedThenEmptyList(page, "VirtualWindowSetting");
    await page.goto(`/admin/window?access_token=${encodeURIComponent(token)}`);

    const save = page.getByRole("button", { name: "ذخیره تنظیمات", exact: true });
    const retry = page.getByRole("button", { name: "تلاش دوباره برای بارگذاری" });

    await expect(retry).toBeVisible();
    await expect(save).toBeDisabled();
    expect(mock.createCalls()).toBe(0);

    await retry.click();
    await expect.poll(mock.listCalls).toBe(2);
    await expect(retry).toBeVisible();
    await expect(save).toBeDisabled();
    expect(mock.createCalls()).toBe(0);

    await retry.click();
    await expect.poll(mock.listCalls).toBe(3);
    await expect(retry).toBeVisible();
    await expect(save).toBeDisabled();
    expect(mock.createCalls()).toBe(0);

    await retry.click();
    await expect.poll(mock.listCalls).toBe(4);
    await expect(retry).toBeHidden();
    await expect(save).toBeEnabled();

    await save.click();
    await page.getByRole("button", { name: "ذخیره", exact: true }).click();
    await expect.poll(mock.createCalls).toBe(1);
  });
});
