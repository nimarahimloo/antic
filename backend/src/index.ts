import "dotenv/config";
import app from "./app.js";
import { prisma } from "./lib/prisma.js";
import { recordDiagnosticEvent, scrubDiagnosticText } from "./services/diagnosticEvents.js";

const port = Number(process.env.PORT) || 3001;
// PM2 production config binds to loopback; container deployments can set HOST=0.0.0.0.
const host = process.env.HOST || "0.0.0.0";

const server = app.listen(port, host, () => {
  console.log(`antic-backend listening on http://${host}:${port}`);
});

function persistProcessError(error: unknown, kind: "unhandled_rejection" | "uncaught_exception") {
  const normalized = error instanceof Error ? error : new Error(String(error));
  console.error(kind, scrubDiagnosticText(normalized.message, 2_000) || "[empty error message]");
  return recordDiagnosticEvent({
    source: "process",
    kind,
    errorType: normalized.name,
    message: normalized.message,
    stack: normalized.stack,
  }).catch((diagnosticError) => {
    const message = diagnosticError instanceof Error ? diagnosticError.message : "unknown error";
    console.error("Failed to persist process diagnostic event", scrubDiagnosticText(message, 1_000) || "unknown error");
  });
}

process.on("unhandledRejection", (reason) => {
  void persistProcessError(reason, "unhandled_rejection");
});

let shuttingDown = false;
async function gracefulShutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}; shutting down gracefully.`);
  const timeout = setTimeout(() => process.exit(1), 10_000);
  timeout.unref();
  server.close(async () => {
    try {
      await prisma.$disconnect();
      clearTimeout(timeout);
      process.exit(0);
    } catch (error) {
      console.error("Failed to close database connection", error);
      process.exit(1);
    }
  });
}

process.on("SIGTERM", () => void gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => void gracefulShutdown("SIGINT"));

let shuttingDownAfterUncaughtException = false;
process.on("uncaughtException", (error) => {
  if (shuttingDownAfterUncaughtException) return;
  shuttingDownAfterUncaughtException = true;
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, 1_500));
  void Promise.race([persistProcessError(error, "uncaught_exception"), timeout]).finally(() => {
    server.close();
    process.exitCode = 1;
    setTimeout(() => process.exit(1), 250).unref();
  });
});
