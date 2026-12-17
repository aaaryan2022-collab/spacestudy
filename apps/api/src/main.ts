import { buildApp } from "./app";
import { env } from "./lib/env";
import { prisma } from "./lib/prisma";

async function main(): Promise<void> {
  const { app } = await buildApp();

  await app.listen({ port: env.API_PORT, host: "0.0.0.0" });

  // Close in reverse order: stop accepting, drain in-flight requests, then drop
  // the database connection so nothing writes after the process is gone.
  const shutdown = async (signal: string) => {
    app.log.info(`${signal} received; shutting down`);
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((err) => {
  console.error("Fatal: API failed to start", err);
  process.exit(1);
});
