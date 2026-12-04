// OWNER ONLY · create or update the Zesty tables in the database.
//   Dry run (default):  npx.cmd tsx scripts/owner/migrate.mts                 → shows which migrations are pending, writes nothing
//   Write:              $env:ZESTY_DB_WRITE="yes"; npx.cmd tsx scripts/owner/migrate.mts --confirm
// The database address is typed into a hidden prompt (or piped in from another program, never shown).
// A Neon address is reached over port 443 (scripts/owner/db-443.mts): Neon does not answer on 5432 from the owner's network.
// Migrations are recorded in Prisma's own _prisma_migrations table, exactly as `prisma migrate deploy` records them.
// The Vercel build does NOT run migrations (a preview build must never change a database).
import { applyMigrations, isNeon, migrationState, ownerPrisma } from "./db-443.mts";
import { describeDb, hiddenPrompt, piped, writeAllowed } from "./prompt.mts";

const write = writeAllowed(process.argv.slice(2));

const url = (await hiddenPrompt("Database address (Neon connection string; hidden): ")).trim();
if (!/^postgres(ql)?:\/\//.test(url)) {
  console.error("That is not a postgres address. Nothing was done.");
  process.exit(1);
}
console.log(`Database: ${piped ? "(given through a pipe — not shown)" : describeDb(url)}${isNeon(url) ? " · over port 443" : ""}`);
console.log(write ? "Mode: WRITE (--confirm and ZESTY_DB_WRITE=yes are both set)" : "Mode: dry run (nothing is written)");

const db = ownerPrisma(url);
let code = 0;
try {
  const st = await migrationState(db);
  console.log(`Applied: ${st.applied.length ? st.applied.join(", ") : "none"}`);
  console.log(`Pending: ${st.pending.length ? st.pending.map((m) => m.name).join(", ") : "none — the database is up to date"}`);
  if (st.problems.length) {
    console.error(`\nStopped — nothing was written:\n  ${st.problems.join("\n  ")}`);
    code = 1;
  } else if (!write) {
    if (st.pending.length) console.log(`\nDry run done. To apply the pending migrations:\n  $env:ZESTY_DB_WRITE="yes"; npx.cmd tsx scripts/owner/migrate.mts --confirm`);
  } else if (st.pending.length) {
    const done = await applyMigrations(db, st.pending);
    const after = await migrationState(db);
    console.log(`\nApplied now: ${done.join(", ")}. Pending after: ${after.pending.length}.`);
    code = after.pending.length || after.problems.length ? 1 : 0;
  }
} catch (e) {
  console.error(`\nFailed: ${(e as Error).message.replace(/postgres(ql)?:\/\/\S+/g, "<address hidden>")}`);
  code = 1;
} finally {
  await db.$disconnect();
}
process.exitCode = code;
