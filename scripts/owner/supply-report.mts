// OWNER ONLY · RR-433 · READ-ONLY counts for the report: Jobs worldwide openings shown, workers by source, the top 5
// country × category gaps. Writes nothing. Prints counts only — never a name, a contact or a company's private data.
//   npx.cmd tsx scripts/owner/supply-report.mts      (the database address at the hidden prompt, or piped)
import { openOwnerDb, safeError } from "./owner-cli.mts";

const { db } = await openOwnerDb([]); // never in write mode
(globalThis as { prisma?: unknown }).prisma = db; // src/lib/prisma.ts reuses this client (Neon over port 443)
process.env.DATABASE_URL ||= "owner-db"; // the public readers only check that a database is configured
let code = 0;
try {
  const { readWorldwide } = await import("../../src/lib/public-worldwide.ts");
  const { readWorkerNumbers } = await import("../../src/lib/public-stats.ts");
  const { listDemand, listWorkers } = await import("../../src/lib/supply/workers.ts");
  const { supplyDemand, isGap } = await import("../../src/lib/supply/match.ts");
  const ww = await readWorldwide();
  console.log(`Jobs worldwide: ${ww ? ww.openings.length : "not readable"} openings shown · new this week ${ww?.numbers.newThisWeek ?? "?"}`);
  if (ww) console.log(`  top countries: ${ww.numbers.byCountry.map(([k, n]) => `${k} ${n}`).join(" · ")}`);
  const workers = await listWorkers();
  const by = (s: string) => workers.filter((w) => w.source === s).length;
  console.log(`Workers: Apply ${by("APPLY")} · Manual ${by("MANUAL")} · Hacker News ${by("HACKER_NEWS")} · total ${workers.length}`);
  const pub = await readWorkerNumbers();
  console.log(`Public worker numbers: ${pub ? `shown (${pub.total})` : "hidden (fewer than 25 registered)"}`);
  const cells = supplyDemand(await listDemand(), workers);
  console.log("Top 5 country × category gaps (openings − workers):");
  for (const c of cells.slice(0, 5)) console.log(`  ${c.country} · ${c.category}: ${c.openings} openings, ${c.workers} workers${isGap(c.openings, c.workers) ? " — high demand, low supply" : ""}`);
} catch (e) {
  console.error(safeError(e));
  code = 1;
} finally {
  await db.$disconnect();
}
process.exitCode = code;
