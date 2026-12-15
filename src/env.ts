import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("production"),
  // Railway injects PORT; the healthcheck also uses it.
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().url().refine((u) => u.startsWith("postgres"), "must be a postgres:// URL"),
  DB_POOL_MAX: z.coerce.number().int().positive().default(10),
  APP_VERSION: z.string().default("dev"),
});

export type Env = z.infer<typeof schema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    console.error(JSON.stringify({ level: "fatal", msg: "Invalid environment", problems }));
    process.exit(1); // crash at startup so Railway never promotes this deployment
  }
  return parsed.data;
}
