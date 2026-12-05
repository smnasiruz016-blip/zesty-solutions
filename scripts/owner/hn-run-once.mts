// OWNER ONLY · RR-433 · one run of the Hacker News "Who wants to be hired?" feed NOW, through the very function the daily cron
// calls (src/lib/supply/hn.ts runHnFeed).
//   Dry run (default):  npx.cmd tsx scripts/owner/hn-run-once.mts
//       reads the current month's thread through the official public API, one request per post, and prints how many posts
//       carry a contact. It writes NOTHING and needs NO database.
//   Write:              $env:ZESTY_DB_WRITE="yes"; npx.cmd tsx scripts/owner/hn-run-once.mts --confirm
//       asks for the database address (hidden), then stores the workers exactly as the daily cron would.
// Nothing is ever sent to anyone. Only counts are printed — never a handle, a contact or a post.
import { writeAllowed } from "./prompt.mts";

const argv = process.argv.slice(2);
let code = 0;
if (!writeAllowed(argv)) {
  const { runHnFeed } = await import("../../src/lib/supply/hn.ts");
  console.log("Mode: dry run (reads Hacker News only; nothing is written; no database)");
  const r = await runHnFeed({ dryRun: true, budgetMs: 30 * 60_000, maxItems: 5000 });
  if (!r.month) { console.log("No \"Who wants to be hired?\" thread found."); code = 1; }
  else console.log(`Thread: ${r.month} · posts ${r.posts} · read ${r.read} · with a contact (would be added) ${r.wouldAdd} · without a contact or deleted ${r.noContact} · not read (budget) ${r.leftForNextRun}\n\nTo store them:\n  $env:ZESTY_DB_WRITE="yes"; npx.cmd tsx scripts/owner/hn-run-once.mts --confirm`);
} else {
  const { openOwnerDb, safeError } = await import("./owner-cli.mts");
  const { db } = await openOwnerDb(argv);
  (globalThis as { prisma?: unknown }).prisma = db; // src/lib/prisma.ts reuses this client (Neon over port 443)
  try {
    const { runHnFeed } = await import("../../src/lib/supply/hn.ts");
    const r = await runHnFeed({ budgetMs: 30 * 60_000, maxItems: 5000 });
    console.log(`Thread: ${r.month ?? "none"} · posts ${r.posts} · read ${r.read} · added ${r.added} · without a contact ${r.noContact} · read before ${r.alreadyRead} · left for the next run ${r.leftForNextRun}`);
    console.log(`Hacker News workers now: ${await db.worker.count({ where: { source: "HACKER_NEWS" } })}`);
  } catch (e) {
    console.error(safeError(e));
    code = 1;
  } finally {
    await db.$disconnect();
  }
}
process.exitCode = code;
