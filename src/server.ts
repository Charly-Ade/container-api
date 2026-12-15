import { loadEnv } from "./env.js";
import { createPool, migrate } from "./db.js";
import { createApp } from "./app.js";

const env = loadEnv(); // validate before doing anything else
const pool = createPool(env);
await migrate(pool);

const server = createApp(env, pool).listen(env.PORT, "0.0.0.0", () =>
  console.log(JSON.stringify({ level: "info", msg: "listening", port: env.PORT, version: env.APP_VERSION })),
);

// Graceful shutdown: Railway sends SIGTERM to the OLD deployment once the NEW one is
// healthy. Finish in-flight requests, close the pool, then exit.
let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(JSON.stringify({ level: "info", msg: "shutting down", signal }));
  const force = setTimeout(() => process.exit(1), 8000);
  force.unref();
  server.close(async () => {
    await pool.end().catch(() => {});
    process.exit(0);
  });
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
