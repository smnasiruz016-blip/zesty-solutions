// OWNER ONLY · RR-432a · one Job Radar fetch NOW, through the very function the daily cron calls (src/lib/radar/run.ts runRadar),
// against the database given at the prompt. No cron URL and no CRON_SECRET are involved.
//   Dry run (default):  npx.cmd tsx scripts/owner/radar-run-once.mts      → how many boards are due, reads nothing
//   Write:              $env:ZESTY_DB_WRITE="yes"; npx.cmd tsx scripts/owner/radar-run-once.mts --confirm [--budget-min 20]
// The run is recorded as a MANUAL fetch ("Fetch now" in the admin), so the history shows it was not the 04:00 cron.
// The first good fetch of a board is its baseline: jobs already open are stored, but not counted as "new today".
// Afterwards it prints the open openings by category (Content Pack §1, from the title) and by country.
import { openOwnerDb, safeError } from "./owner-cli.mts";

const argv = process.argv.slice(2);
const budgetMin = Math.min(Math.max(Number(argv[argv.indexOf("--budget-min") + 1]) || 20, 1), 60);
const { db, write } = await openOwnerDb(argv);
// src/lib/prisma.ts reuses a client already on globalThis: give it this one (Neon over port 443) BEFORE the radar is loaded
(globalThis as { prisma?: unknown }).prisma = db;
const { runRadar } = await import("../../src/lib/radar/run.ts");
const { categoryOf } = await import("../../src/lib/radar/category.ts");
const { openingCountry } = await import("../../src/lib/radar/country-name.ts");

let code = 0;
try {
  const due = await db.company.count({ where: { active: true, ats: { not: "MANUAL" }, boardToken: { not: null }, OR: [{ nextFetchAfter: null }, { nextFetchAfter: { lte: new Date() } }] } });
  console.log(`Boards due now: ${due}`);
  if (!write) {
    console.log(`\nDry run done. To read them:\n  $env:ZESTY_DB_WRITE="yes"; npx.cmd tsx scripts/owner/radar-run-once.mts --confirm`);
  } else {
    const t0 = Date.now();
    const r = await runRadar({ trigger: "MANUAL", budgetMs: budgetMin * 60_000 });
    if (r.refused) { console.log(`Refused: ${r.refused}`); code = 1; }
    else {
      const o = r.outcomes;
      console.log(`Run ${r.runId} done in ${Math.round((Date.now() - t0) / 1000)} s: ${o.length} boards read · OK ${o.filter((x) => x.health === "OK").length} · EMPTY ${o.filter((x) => x.health === "EMPTY").length} · BROKEN ${o.filter((x) => x.health === "BROKEN").length} · left for the next run ${r.skipped}`);
      for (const x of [...o].sort((a, b) => a.name.localeCompare(b.name))) console.log(`  ${x.health.padEnd(6)} ${x.name} — ${x.detail}`);
    }
  }
  { // the summary is read-only: the dry run shows it too
    const open = await db.opening.findMany({ where: { closedAt: null }, select: { title: true, country: true, location: true, remote: true, company: { select: { country: true } } } });
    const tally = (f: (x: (typeof open)[number]) => string) => [...open.reduce((m, x) => m.set(f(x), (m.get(f(x)) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
    console.log(`\nOpen openings now: ${open.length}`);
    console.log(`By category: ${tally((x) => categoryOf(x.title)).map(([k, n]) => `${k} ${n}`).join(" · ")}`);
    console.log(`By country (the board's own country, else its location, else the company's): ${tally((x) => openingCountry({ country: x.country, location: x.location, remote: x.remote, companyCountry: x.company.country })).slice(0, 40).map(([k, n]) => `${k} ${n}`).join(" · ")}`);
  }
} catch (e) {
  console.error(`\nFailed: ${safeError(e)}`);
  code = 1;
} finally {
  await db.$disconnect();
}
process.exitCode = code; // not process.exit(): on Windows that can abort while the prompt's stdin is closing
