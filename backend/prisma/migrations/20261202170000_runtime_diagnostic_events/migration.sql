CREATE TABLE "diagnostic_events" (
    "id" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "error_type" TEXT,
    "message" TEXT NOT NULL,
    "stack" TEXT,
    "route" TEXT,
    "method" TEXT,
    "status_code" INTEGER,
    "request_id" TEXT,
    "user_agent" TEXT,
    "occurrences" INTEGER NOT NULL DEFAULT 1,
    "first_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "diagnostic_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "diagnostic_events_fingerprint_key"
    ON "diagnostic_events"("fingerprint");
CREATE INDEX "diagnostic_events_last_seen_at_idx"
    ON "diagnostic_events"("last_seen_at");
CREATE INDEX "diagnostic_events_source_last_seen_at_idx"
    ON "diagnostic_events"("source", "last_seen_at");
