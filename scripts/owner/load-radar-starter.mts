// OWNER ONLY · RR-432a · load the Job Radar starter list (scripts/owner/radar-starter-list.mts) into the database.
//   Dry run (default):  npx.cmd tsx scripts/owner/load-radar-starter.mts                → lists what would be added
//   Write:              $env:ZESTY_DB_WRITE="yes"; npx.cmd tsx scripts/owner/load-radar-starter.mts --confirm
// Re-runnable: a company already on the list (same board) is left exactly as it is. Every new one is a PROSPECT with the note
// "starter list, found via <its careers page>". Nothing is fetched here: the radar reads the boards (load first, then run).
import { openOwnerDb, safeError } from "./owner-cli.mts";
import { loadStarter } from "./owner-loads.mts";
import { STARTER } from "./radar-starter-list.mts";

const { db, write } = await openOwnerDb();
let code = 0;
try {
  const r = await loadStarter(db, STARTER, write);
  const byRegion = new Map<string, number>();
  for (const s of STARTER) byRegion.set(s.region, (byRegion.get(s.region) ?? 0) + 1);
  console.log(`Starter list: ${STARTER.length} companies · ${[...byRegion].map(([k, n]) => `${k} ${n}`).join(" · ")}`);
  console.log(`${write ? "Added" : "Would add"}: ${r.added.length}${r.added.length ? ` (${r.added.join(", ")})` : ""}`);
  console.log(`Already on the list (left as they are): ${r.existing.length}`);
  console.log(`Companies in the database now: ${await db.company.count()}`);
  if (!write && r.added.length) console.log(`\nDry run done. To load them:\n  $env:ZESTY_DB_WRITE="yes"; npx.cmd tsx scripts/owner/load-radar-starter.mts --confirm`);
} catch (e) {
  console.error(`\nFailed: ${safeError(e)}`);
  code = 1;
} finally {
  await db.$disconnect();
}
process.exitCode = code; // not process.exit(): on Windows that can abort while the prompt's stdin is closing
