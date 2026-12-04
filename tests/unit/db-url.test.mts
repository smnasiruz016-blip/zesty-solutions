// RR-431b · how the app and the owner scripts reach the database. No network, no real address (no passwords anywhere).
import assert from "node:assert/strict";
import { test } from "node:test";
import { neonConfig } from "@neondatabase/serverless";
import { isNeon, localMigrations, ownerPrisma, statements } from "../../scripts/owner/db-443.mts";
import { runtimeDatabaseUrl } from "../../src/lib/db-url.ts";

test("the pooled Neon address gets pgbouncer=true and loses channel_binding (Prisma on Vercel)", () => {
  const out = new URL(runtimeDatabaseUrl("postgresql://app@ep-quiet-sun-a1b2-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require")!); // synthetic-test-data
  assert.equal(out.searchParams.get("pgbouncer"), "true");
  assert.equal(out.searchParams.get("channel_binding"), null);
  assert.equal(out.searchParams.get("sslmode"), "require");
  assert.equal(out.hostname, "ep-quiet-sun-a1b2-pooler.us-east-1.aws.neon.tech");
});

test("a direct (non-pooler) address keeps no pgbouncer flag; a local one gets no sslmode; nothing set stays unset", () => {
  const direct = new URL(runtimeDatabaseUrl("postgresql://app@ep-quiet-sun-a1b2.us-east-1.aws.neon.tech/neondb?sslmode=require")!); // synthetic-test-data
  assert.equal(direct.searchParams.get("pgbouncer"), null);
  assert.equal(runtimeDatabaseUrl("postgresql://postgres@127.0.0.1:5432/zesty_test"), "postgresql://postgres@127.0.0.1:5432/zesty_test");
  assert.equal(runtimeDatabaseUrl(undefined), undefined);
  assert.equal(runtimeDatabaseUrl("not a url"), "not a url");
});

test("owner scripts: a Neon address goes over WebSockets on port 443, a local one over the ordinary connection", async () => {
  class FakeWS {}
  assert.equal(isNeon("postgresql://app@ep-x.us-east-1.aws.neon.tech/neondb"), true); // synthetic-test-data
  assert.equal(isNeon("postgresql://postgres@127.0.0.1:55435/zesty_test"), false);
  const db = ownerPrisma("postgresql://app@ep-x.us-east-1.aws.neon.tech/neondb?sslmode=require", FakeWS); // synthetic-test-data
  assert.equal(neonConfig.useSecureWebSocket, true, "wss:// — port 443");
  assert.equal((neonConfig.wsProxy as (h: string) => string)("ep-x.us-east-1.aws.neon.tech"), "ep-x.us-east-1.aws.neon.tech/v2");
  assert.equal(neonConfig.webSocketConstructor, FakeWS);
  await db.$disconnect();
  assert.throws(() => ownerPrisma("postgresql://app@ep-x.us-east-1.aws.neon.tech/neondb", null), /WebSocket/); // synthetic-test-data
});

test("the init migration splits into its statements; a function body is refused", () => {
  const [init] = localMigrations();
  const steps = statements(init.sql);
  assert.ok(steps.length > 10);
  assert.ok(steps.every((s) => !s.endsWith(";") && s.length > 0));
  assert.ok(steps.some((s) => s.startsWith('CREATE TABLE "Opening"')));
  assert.match(init.checksum, /^[0-9a-f]{64}$/);
  assert.deepEqual(statements("-- a comment\nCREATE TABLE a (x int);\n\nCREATE INDEX b ON a(x);\n"), ["CREATE TABLE a (x int)", "CREATE INDEX b ON a(x)"]);
  assert.throws(() => statements("CREATE FUNCTION f() RETURNS int AS $$ SELECT 1; $$ LANGUAGE sql;"), /function body/);
});
