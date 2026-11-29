import "dotenv/config";

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  const visible = local.slice(0, 1);
  return `${visible}${"*".repeat(Math.max(2, local.length - 1))}@${domain}`;
}

function validateConfiguration() {
  if (process.env.NODE_ENV !== "production") {
    throw new Error("This command is restricted to NODE_ENV=production.");
  }

  const databaseUrl = process.env.DATABASE_URL ?? "";
  if (!/^postgres(?:ql)?:\/\//i.test(databaseUrl)) {
    throw new Error("DATABASE_URL must use PostgreSQL. No database changes were made.");
  }

  const jwtSecret = process.env.JWT_SECRET?.trim() ?? "";
  if (jwtSecret.length < 32 || jwtSecret === "dev-secret-change-me") {
    throw new Error("JWT_SECRET must be a strong production secret of at least 32 characters.");
  }

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? "";
  if (
    !email ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.endsWith("@antic.local") ||
    email.endsWith("@example.test")
  ) {
    throw new Error("Set ADMIN_EMAIL to a valid, real administrator email address.");
  }

  const password = process.env.ADMIN_PASSWORD ?? "";
  const passwordLength = Array.from(password).length;
  const passwordBytes = Buffer.byteLength(password, "utf8");
  if (passwordLength < 16 || passwordBytes > 72 || password === "admin123") {
    throw new Error("ADMIN_PASSWORD must be 16 or more characters and no more than 72 UTF-8 bytes.");
  }

  const fullName = (process.env.ADMIN_NAME ?? "مدیر آنتیک").trim();
  if (!fullName || fullName.length > 120) {
    throw new Error("ADMIN_NAME must contain 1 to 120 characters.");
  }

  return { email, password, fullName };
}

async function main() {
  const { email, password, fullName } = validateConfiguration();

  // Load application modules only after dotenv/config has populated process.env.
  const [{ prisma }, { hashPassword }] = await Promise.all([
    import("../src/lib/prisma.js"),
    import("../src/lib/auth.js"),
  ]);

  try {
    const created = await prisma.$transaction(
      async (tx) => {
        const adminCount = await tx.user.count({ where: { role: "admin" } });
        if (adminCount !== 0) {
          throw new Error("An administrator already exists. Refusing to create or replace another account.");
        }

        const existingUser = await tx.user.findUnique({ where: { email } });
        if (existingUser) {
          throw new Error("This email already belongs to an account. Refusing to promote or overwrite it.");
        }

        const passwordHash = await hashPassword(password);
        return tx.user.create({
          data: {
            email,
            passwordHash,
            fullName,
            role: "admin",
          },
          select: {
            id: true,
            email: true,
            role: true,
            createdAt: true,
          },
        });
      },
      { isolationLevel: "Serializable" },
    );

    console.log("Production administrator created.");
    console.log(`Email: ${maskEmail(created.email ?? email)}`);
    console.log(`Account ID: ${created.id}`);
    console.log("Password was not displayed or written to disk by this command.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown administrator bootstrap error.";
  console.error(`Admin bootstrap failed: ${message}`);
  process.exitCode = 1;
});
