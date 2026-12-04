// OWNER SCRIPTS · how they reach the database.
// From the owner's network, Neon does not answer on port 5432. A Neon address is therefore always reached over
// HTTPS/WebSockets on port 443 (Neon's serverless driver + Prisma's Neon adapter). Any other address (a local test database)
// uses the ordinary Prisma connection. The owner never changes network settings. The app itself is not changed: on Vercel it
// connects normally (src/lib/prisma.ts).
import { createHash, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { neonConfig } from "@neondatabase/serverless";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@prisma/client";

/** Interactive transactions on a slow network: Prisma's 5 s default expires (RR-413). */
export const TX_LIMITS = { timeout: 300_000, maxWait: 60_000 } as const;

export const isNeon = (url: string): boolean => {
  try { return /\.neon\.tech$/.test(new URL(url).hostname); } catch { return false; }
};

export function ownerPrisma(url: string, ws: unknown = (globalThis as { WebSocket?: unknown }).WebSocket): PrismaClient {
  if (!isNeon(url)) return new PrismaClient({ datasourceUrl: url });
  if (!ws) throw new Error("this Node has no WebSocket (Node 22 or newer is needed)");
  neonConfig.webSocketConstructor = ws as typeof WebSocket;
  neonConfig.useSecureWebSocket = true; // wss:// → port 443
  neonConfig.wsProxy = (host: string) => `${host}/v2`; // Neon's WebSocket endpoint on the database host, port 443
  neonConfig.pipelineConnect = false;
  return new PrismaClient({ adapter: new PrismaNeon({ connectionString: url, connectionTimeoutMillis: 60_000 }) });
}

// ── migrations, the way `prisma migrate deploy` records them, so Prisma's own tools agree afterwards ──────────────────────
const MIGRATIONS_DIR = join(import.meta.dirname, "..", "..", "prisma", "migrations");

export type Migration = { name: string; sql: string; checksum: string };

export function localMigrations(dir = MIGRATIONS_DIR): Migration[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
    .map((name) => {
      const buf = readFileSync(join(dir, name, "migration.sql"));
      return { name, sql: buf.toString("utf8"), checksum: createHash("sha256").update(buf).digest("hex") };
    });
}

/** Prisma's own bookkeeping table, exactly as `prisma migrate deploy` creates it. */
const MIGRATIONS_TABLE = `CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    "id"                    VARCHAR(36) PRIMARY KEY NOT NULL,
    "checksum"              VARCHAR(64) NOT NULL,
    "finished_at"           TIMESTAMPTZ,
    "migration_name"        VARCHAR(255) NOT NULL,
    "logs"                  TEXT,
    "rolled_back_at"        TIMESTAMPTZ,
    "started_at"            TIMESTAMPTZ NOT NULL DEFAULT now(),
    "applied_steps_count"   INTEGER NOT NULL DEFAULT 0
)`;

/** Splits a Prisma-generated migration into statements (comments dropped; Prisma emits no function bodies here). */
export function statements(sql: string): string[] {
  if (/\$\$|\bDO\s+\$|CREATE\s+(OR\s+REPLACE\s+)?FUNCTION/i.test(sql)) throw new Error("this migration has a function body; apply it with prisma migrate deploy from a network that reaches port 5432");
  return sql
    .split(/\r?\n/)
    .filter((l) => !/^\s*--/.test(l))
    .join("\n")
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export type MigrationState = { applied: string[]; pending: Migration[]; problems: string[] };

export async function migrationState(db: PrismaClient, all = localMigrations()): Promise<MigrationState> {
  const exists = await db.$queryRawUnsafe<{ t: string | null }[]>(`SELECT to_regclass('public._prisma_migrations')::text AS t`);
  const rows = exists[0]?.t
    ? await db.$queryRawUnsafe<{ migration_name: string; checksum: string; finished_at: Date | null; rolled_back_at: Date | null }[]>(
        `SELECT migration_name, checksum, finished_at, rolled_back_at FROM "_prisma_migrations"`)
    : [];
  const done = rows.filter((r) => r.finished_at && !r.rolled_back_at);
  const problems: string[] = [];
  for (const r of rows) if (!r.finished_at && !r.rolled_back_at) problems.push(`${r.migration_name} started but never finished`);
  for (const r of done) {
    const local = all.find((m) => m.name === r.migration_name);
    if (!local) problems.push(`${r.migration_name} is in the database but not in this repo`);
    else if (local.checksum !== r.checksum) problems.push(`${r.migration_name} was changed after it was applied (checksum differs)`);
  }
  if (!exists[0]?.t) {
    const tables = await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT count(*) AS n FROM information_schema.tables WHERE table_schema = 'public'`);
    if (Number(tables[0]?.n ?? 0) > 0) problems.push("the database already has tables but no migration history — refusing (is this the right database?)");
  }
  return { applied: done.map((r) => r.migration_name), pending: all.filter((m) => !done.some((r) => r.migration_name === m.name)), problems };
}

/** Applies each pending migration in its own transaction: its statements, then its row in _prisma_migrations. */
export async function applyMigrations(db: PrismaClient, pending: Migration[]): Promise<string[]> {
  await db.$executeRawUnsafe(MIGRATIONS_TABLE);
  const applied: string[] = [];
  for (const m of pending) {
    await db.$transaction(async (tx) => {
      const started = new Date();
      const steps = statements(m.sql);
      for (const s of steps) await tx.$executeRawUnsafe(s);
      await tx.$executeRawUnsafe(
        `INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) VALUES ($1, $2, now(), $3, NULL, NULL, $4, 1)`,
        randomUUID(), m.checksum, m.name, started);
    }, TX_LIMITS);
    applied.push(m.name);
  }
  return applied;
}
