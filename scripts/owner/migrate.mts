// OWNER ONLY · create or update the Zesty tables in the database.
//   Dry run (default):  npx.cmd tsx scripts/owner/migrate.mts                 → shows which migrations are pending, writes nothing
//   Write:              $env:ZESTY_DB_WRITE="yes"; npx.cmd tsx scripts/owner/migrate.mts --confirm
// The database address is typed into a hidden prompt; it is passed to Prisma in the child process environment only.
// The Vercel build does NOT run migrations (a preview build must never change a database).
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describeDb, hiddenPrompt, writeAllowed } from "./prompt.mts";

const ROOT = join(import.meta.dirname, "..", "..");
const PRISMA = join(ROOT, "node_modules", "prisma", "build", "index.js");
const write = writeAllowed(process.argv.slice(2));

const url = (await hiddenPrompt("Database address (Neon «pooled» connection string; hidden): ")).trim();
if (!/^postgres(ql)?:\/\//.test(url)) {
  console.error("That is not a postgres address. Nothing was done.");
  process.exit(1);
}
console.log(`Database: ${describeDb(url)}`);
console.log(write ? "Mode: WRITE (--confirm and ZESTY_DB_WRITE=yes are both set)" : "Mode: dry run (nothing is written)");

const env = { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url, PRISMA_HIDE_UPDATE_MESSAGE: "1" };
const run = (args: string[]) => spawnSync(process.execPath, [PRISMA, ...args], { cwd: ROOT, env, stdio: "inherit", windowsHide: true });

const status = run(["migrate", "status"]);
if (!write) {
  console.log(`\nDry run done (prisma migrate status exit ${status.status}). To apply the pending migrations:\n  $env:ZESTY_DB_WRITE="yes"; npx.cmd tsx scripts/owner/migrate.mts --confirm`);
  process.exit(0);
}
const r = run(["migrate", "deploy"]);
console.log(r.status === 0 ? "\nMigrations applied." : `\nprisma migrate deploy failed (exit ${r.status}).`);
process.exit(r.status ?? 1);
