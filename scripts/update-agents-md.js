#!/usr/bin/env node
/**
 * update-agents-md.js — no-op.
 *
 * AGENTS.md is a manually maintained, reconciled instruction file. It is NOT
 * regenerated from hardcoded strings here, because the previous generator
 * emitted stale claims (e.g. `tsx watch`, `tsx prisma/seed.ts`,
 * `node dist/src/index.js`, `src/api/client.ts` removed, `installCategories.js`,
 * tracked `bun.lock`, `bun run test` = smoke + functional, `/.well-known` /
 * `/auth.md` proxied by the frontend) and would revert manual corrections.
 *
 * Kept so `scripts/auto-fix-and-update.sh` / `.github/workflows/main-update.yml`
 * can still call `node scripts/update-agents-md.js`. It verifies AGENTS.md exists
 * and leaves it unchanged. Edit `AGENTS.md` directly; verify against
 * `package.json`, `backend/package.json`, `*.config.*`, `.gitignore`, and CI.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const AGENTS_MD = path.join(ROOT, "AGENTS.md");

if (!fs.existsSync(AGENTS_MD)) {
  throw new Error(`AGENTS.md not found at ${AGENTS_MD}`);
}

console.log("   ✓ AGENTS.md left unchanged (manual source of truth; not regenerated)");
