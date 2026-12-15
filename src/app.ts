import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import type pg from "pg";
import type { Env } from "./env.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(here, "../public");

export function createApp(env: Env, pool: pg.Pool) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "100kb" }));

  // Readiness: proves the process is up AND can reach Postgres.
  app.get("/health", async (_req, res) => {
    const started = Date.now();
    try {
      await Promise.race([
        pool.query("SELECT 1"),
        new Promise((_, rej) => setTimeout(() => rej(new Error("db timeout")), 2000)),
      ]);
      res.set("Cache-Control", "no-store").status(200).json({
        status: "ok", db: "up", version: env.APP_VERSION, dbLatencyMs: Date.now() - started,
      });
    } catch (err) {
      console.error(JSON.stringify({ level: "error", msg: "health check failed", err: String(err) }));
      res.set("Cache-Control", "no-store").status(503).json({ status: "degraded", db: "down" });
    }
  });

  // Real functionality: a tiny notes API.
  app.get("/api/notes", async (_req, res) => {
    const { rows } = await pool.query("SELECT id, body, created_at FROM notes ORDER BY id DESC LIMIT 50");
    res.set("Cache-Control", "no-store").json(rows);
  });
  app.post("/api/notes", async (req, res) => {
    const parsed = z.object({ body: z.string().min(1).max(500) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const { rows } = await pool.query("INSERT INTO notes (body) VALUES ($1) RETURNING id, body, created_at", [parsed.data.body]);
    res.status(201).json(rows[0]);
  });

  // Static assets. Vite emits /assets/<name>-<contenthash>.<ext>, so the URL changes
  // whenever content changes, which makes a one-year immutable cache safe.
  app.use(
    "/assets",
    express.static(path.join(webRoot, "assets"), {
      immutable: true,
      maxAge: "1y",
      index: false,
      fallthrough: false, // missing hashed asset = 404, never the HTML shell
    }),
  );

  // The HTML entry point must always be revalidated so users pick up new hashes.
  const sendIndex = (_req: express.Request, res: express.Response) =>
    res.set("Cache-Control", "no-cache").sendFile(path.join(webRoot, "index.html"));
  app.get("/", sendIndex);
  app.get(/^\/(?!api\/|health|assets\/).*/, sendIndex); // SPA fallback

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(JSON.stringify({ level: "error", err: String(err) }));
    res.status(500).json({ error: "internal error" });
  });
  return app;
}
