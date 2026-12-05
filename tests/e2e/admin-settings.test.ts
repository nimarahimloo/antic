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

type RetryResponse = "malformed" | "missing-id" | "empty";

async function mockFailedMalformedThenEmptyList(page: Page, entityName: string) {
  let listCalls = 0;
  let completedListCalls = 0;
  let inFlightListCalls = 0;
  let createCalls = 0;
  const queuedResponses: RetryResponse[] = [];

  await page.route(`**/api/entities/${entityName}**`, async (route) => {
    const method = route.request().method();
    if (method === "GET") {
      listCalls += 1;
      inFlightListCalls += 1;
      const retryResponse = queuedResponses.shift();
      try {
        if (!retryResponse) {
          await route.fulfill({
            status: 503,
            contentType: "application/json",
            body: JSON.stringify({ error: "temporary failure" }),
          });
        } else if (retryResponse === "malformed") {
          // A successful but malformed body is not an explicit no-record result.
          await route.fulfill({ status: 200, json: { items: "not-a-list" } });
        } else if (retryResponse === "missing-id") {
          // A row without an ID is also not proof that no record exists.
          await route.fulfill({ status: 200, json: [{}] });
        } else {
          await route.fulfill({ status: 200, json: [] });
        }
      } finally {
        inFlightListCalls -= 1;
        completedListCalls += 1;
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
    entityName,
    listCalls: () => listCalls,
    completedListCalls: () => completedListCalls,
    inFlightListCalls: () => inFlightListCalls,
    createCalls: () => createCalls,
    queueRetryResponse: (response: RetryResponse) => {
      queuedResponses.push(response);
    },
  };
}

async function retryWithResponse(
  page: Page,
  retry: ReturnType<Page["getByRole"]>,
  mock: Awaited<ReturnType<typeof mockFailedMalformedThenEmptyList>>,
  response: RetryResponse,
) {
  const callsBeforeRetry = mock.listCalls();
  const completedBeforeRetry = mock.completedListCalls();
  const responsePromise = page.waitForResponse(
    (candidate) =>
      candidate.url().includes(`/api/entities/${mock.entityName}`) &&
      candidate.request().method() === "GET",
  );
  mock.queueRetryResponse(response);
  await retry.click();
  expect((await responsePromise).ok()).toBeTruthy();
  await expect.poll(mock.listCalls).toBeGreaterThan(callsBeforeRetry);
  await expect.poll(mock.completedListCalls).toBeGreaterThan(completedBeforeRetry);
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
    await expect.poll(mock.inFlightListCalls).toBe(0);

    await retryWithResponse(page, retry, mock, "malformed");
    await expect(retry).toBeVisible();
    await expect(save).toBeDisabled();
    expect(mock.createCalls()).toBe(0);

    await retryWithResponse(page, retry, mock, "missing-id");
    await expect(retry).toBeVisible();
    await expect(save).toBeDisabled();
    expect(mock.createCalls()).toBe(0);

    await retryWithResponse(page, retry, mock, "empty");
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
    await expect.poll(mock.inFlightListCalls).toBe(0);

    await retryWithResponse(page, retry, mock, "malformed");
    await expect(retry).toBeVisible();
    await expect(save).toBeDisabled();
    expect(mock.createCalls()).toBe(0);

    await retryWithResponse(page, retry, mock, "missing-id");
    await expect(retry).toBeVisible();
    await expect(save).toBeDisabled();
    expect(mock.createCalls()).toBe(0);

    await retryWithResponse(page, retry, mock, "empty");
    await expect(retry).toBeHidden();
    await expect(save).toBeEnabled();

    await save.click();
    await page.getByRole("button", { name: "ذخیره", exact: true }).click();
    await expect.poll(mock.createCalls).toBe(1);
  });
});
