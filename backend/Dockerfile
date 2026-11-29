# syntax=docker/dockerfile:1
FROM oven/bun:1.4.5-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM oven/bun:1.4.5-alpine AS builder
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN bunx prisma generate --schema=prisma/schema.prisma
RUN bun run build

FROM oven/bun:1.4.5-alpine AS runner
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl && addgroup -S -g 1001 app && adduser -S -u 1001 -G app app
ENV NODE_ENV=production
ENV PORT=3001
ENV DATABASE_URL="file:/app/data/dev.db"
COPY --from=builder --chown=app:app /app/node_modules ./node_modules
COPY --from=builder --chown=app:app /app/dist ./dist
COPY --from=builder --chown=app:app /app/prisma ./prisma
COPY --from=builder --chown=app:app /app/package.json ./package.json
COPY --from=builder --chown=app:app /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=app:app /app/node_modules/@prisma/client ./node_modules/@prisma/client
COPY --chown=app:app docker-entrypoint.sh ./docker-entrypoint.sh
RUN mkdir -p /app/uploads /app/data && chown -R app:app /app/uploads /app/data
USER app
EXPOSE 3001
CMD ["sh", "/app/docker-entrypoint.sh"]
