import assert from "node:assert/strict";
import { after, test } from "node:test";
import { randomUUID } from "node:crypto";
import type { Server } from "node:http";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET ??= "dashboard-overview-integration-test-secret-2026";

const [{ default: app }, { prisma }, { signToken }] = await Promise.all([
  import("../src/app.js"),
  import("../src/lib/prisma.js"),
  import("../src/lib/auth.js"),
]);

let server: Server | null = null;
const createdUserIds: string[] = [];

test("admin overview is protected and returns live PostgreSQL counts", async () => {
  const suffix = randomUUID();
  const adminEmail = `dashboard-admin-${suffix}@example.test`;
  const userEmail = `dashboard-user-${suffix}@example.test`;

  const [admin, regularUser] = await Promise.all([
    prisma.user.create({
      data: {
        email: adminEmail,
        fullName: "Dashboard Test Admin",
        role: "admin",
      },
    }),
    prisma.user.create({
      data: {
        email: userEmail,
        fullName: "Dashboard Test User",
        role: "user",
      },
    }),
  ]);
  createdUserIds.push(admin.id, regularUser.id);

  const adminToken = signToken({
    sub: admin.id,
    email: admin.email!,
    role: admin.role,
  });
  const userToken = signToken({
    sub: regularUser.id,
    email: regularUser.email!,
    role: regularUser.role,
  });

  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => {
    server!.once("listening", resolve);
    server!.once("error", reject);
  });

  const address = server.address();
  assert.ok(address && typeof address === "object");
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const [anonymousResponse, regularResponse, adminResponse] = await Promise.all([
    fetch(`${baseUrl}/api/diagnostic/overview`),
    fetch(`${baseUrl}/api/diagnostic/overview`, {
      headers: { Authorization: `Bearer ${userToken}` },
    }),
    fetch(`${baseUrl}/api/diagnostic/overview`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    }),
  ]);

  assert.equal(anonymousResponse.status, 401);
  assert.equal(regularResponse.status, 403);
  assert.equal(adminResponse.status, 200);
  assert.equal(adminResponse.headers.get("cache-control"), "private, no-store");
  await Promise.all([anonymousResponse.text(), regularResponse.text()]);

  const [totalUsers, totalProducts, totalModels, totalCategories, totalRequests] =
    await Promise.all([
      prisma.user.count({ where: { role: { not: "admin" } } }),
      prisma.product.count(),
      prisma.curtainModel.count(),
      prisma.curtainCategory.count({ where: { inCatalog: true } }),
      prisma.consultationRequest.count(),
    ]);

  assert.deepEqual(await adminResponse.json(), {
    totalUsers,
    totalProducts,
    totalModels,
    totalCategories,
    totalRequests,
  });
});

after(async () => {
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server!.close((error) => (error ? reject(error) : resolve()));
    });
  }

  if (createdUserIds.length) {
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  await prisma.$disconnect();
});
