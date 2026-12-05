# Claude guidance

Read [AGENTS.md](AGENTS.md) before changing this repository. It contains the architecture, domain boundaries, authentication rules, environment constraints, database rules, and test commands.

The repository is a two-package application: a Next.js frontend at the root and an Express/Prisma backend in `backend/`. Use Bun 1.4.5 and Node.js 22+, keep the two lockfiles committed, and do not mix the curtain catalog domain with the accessory shop domain.

Preserve real test coverage and authorization behavior. Do not disable, skip, or weaken tests merely to make CI pass. For setup and operational details, use [README.md](README.md), [API_MAP.md](API_MAP.md), and [backend/HOW_TO_RUN.md](backend/HOW_TO_RUN.md).
