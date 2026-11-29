import assert from "node:assert/strict";
import { after, test } from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/prisma.js";

const testId = `prob-test-${randomUUID()}`;

test("diagnostic problems support create, filter, group and update on PostgreSQL", async () => {
  const created = await prisma.diagnosticProblem.create({
    data: {
      id: testId,
      title: "PostgreSQL diagnostics test",
      status: "open",
      severity: "high",
      category: "database",
      frontendUrl: "https://example.test",
    },
  });

  assert.equal(created.title, "PostgreSQL diagnostics test");
  assert.equal(created.status, "open");

  const updated = await prisma.diagnosticProblem.update({
    where: { id: testId },
    data: { status: "fixed", fixNotes: "Verified through Prisma" },
  });
  assert.equal(updated.status, "fixed");
  assert.equal(updated.fixNotes, "Verified through Prisma");

  const filtered = await prisma.diagnosticProblem.findMany({
    where: { category: "database", status: "fixed" },
  });
  assert.ok(filtered.some((row) => row.id === testId));

  const grouped = await prisma.diagnosticProblem.groupBy({
    by: ["status"],
    where: { id: testId },
    _count: { _all: true },
  });
  assert.equal(grouped[0]?._count._all, 1);
});

after(async () => {
  await prisma.diagnosticProblem.deleteMany({ where: { id: testId } });
  await prisma.$disconnect();
});
