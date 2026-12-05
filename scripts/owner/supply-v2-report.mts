// OWNER ONLY · RR-435 · READ-ONLY report for the RR-435 report. Nothing is written to the database.
// Fast form (owner, 6 Dec): it scores ONLY 10 sample jobs, each against the workers of its own country × category slot,
// never every job against every worker (that ran for more than 15 minutes on production).
//   1. matching before → after on 10 sample jobs: before = the RR-433 category rule (src/lib/supply/match.ts fits),
//      after = "Workers who fit" (score 60+, src/lib/supply/score.ts), both over the workers of the job's slot;
//      and 3 examples of why a worker scored high — ANONYMOUS: skills, years, country and open-to only, never a name or contact;
//   2. open board openings not seen for 7 days (one count query);
//   3. the state of the boards named in the command (one query).
//   npx.cmd tsx scripts/owner/supply-v2-report.mts
import { openOwnerDb, safeError } from "./owner-cli.mts";

const { db } = await openOwnerDb([]); // read-only, whatever the flags say
(globalThis as { prisma?: unknown }).prisma = db;
const { listDemand, listWorkers } = await import("../../src/lib/supply/workers.ts");
const { fits, supplyDemand, inSlot, slotCountry } = await import("../../src/lib/supply/match.ts");
const { FIT_MIN, matchScore, scoreParts } = await import("../../src/lib/supply/score.ts");
const { staleBefore } = await import("../../src/lib/radar/open.ts");

const BOARDS = ["Binance", "OKX", "Invisible Technologies", "Toloka", "Hostaway"];
const t0 = Date.now();
const took = () => `${((Date.now() - t0) / 1000).toFixed(1)} s`;
let code = 0;
try {
  const now = new Date();
  const [demand, workers] = await Promise.all([listDemand(now), listWorkers()]);
  console.log(`Open openings (RR-435 rule): ${demand.filter((d) => d.kind === "opening").length} · Zesty jobs: ${demand.filter((d) => d.kind === "job").length} · workers: ${workers.length} · read in ${took()}`);

  // 1. ten sample slots: the country × category rows with the most workers (then jobs), at most 3 per category;
  //    one job per slot, the newest. Only slot membership is checked here, no scoring.
  const cells = supplyDemand(demand, workers).filter((c) => c.openings > 0 && c.workers > 0)
    .sort((a, b) => b.workers - a.workers || b.openings - a.openings || a.country.localeCompare(b.country));
  const jobsBySlot = new Map<string, typeof demand>();
  for (const d of demand) {
    const k = `${slotCountry(d.country).toLowerCase()}|${d.category}`;
    (jobsBySlot.get(k) ?? jobsBySlot.set(k, []).get(k)!).push(d);
  }
  const perCat = new Map<string, number>();
  const sample: { d: (typeof demand)[number]; slotWorkers: typeof workers }[] = [];
  for (const c of cells) {
    if (sample.length >= 10) break;
    if ((perCat.get(c.category) ?? 0) >= 3) continue;
    const jobs = jobsBySlot.get(`${c.country.toLowerCase()}|${c.category}`) ?? [];
    const d = [...jobs].sort((a, b) => (b.firstSeenAt?.getTime() ?? 0) - (a.firstSeenAt?.getTime() ?? 0))[0];
    if (!d) continue;
    perCat.set(c.category, (perCat.get(c.category) ?? 0) + 1);
    sample.push({ d, slotWorkers: workers.filter((w) => inSlot(w, c.country, c.category)) });
  }
  console.log(`\nMatching before (category rule) → after (score ${FIT_MIN}+), ${sample.length} sample jobs, each over the workers of its own slot:`);
  let tb = 0, ta = 0;
  const pairs: { w: (typeof workers)[number]; d: (typeof demand)[number]; s: number }[] = [];
  for (const { d, slotWorkers } of sample) {
    const before = slotWorkers.filter((w) => fits(w, d)).length;
    let after = 0;
    for (const w of slotWorkers) { const s = matchScore(w, d); if (s >= FIT_MIN) { after++; pairs.push({ w, d, s }); } }
    tb += before; ta += after;
    console.log(`  ${d.title} — ${d.company}, ${d.country} [${d.category}${d.remote ? ", remote" : ""}] · ${slotWorkers.length} workers in the slot: ${before} → ${after}`);
  }
  console.log(`  The ${sample.length} jobs together: ${tb} → ${ta} · scored in ${took()}`);

  // 3 examples: the highest scores, three different workers on three different jobs
  console.log(`\nWhy a worker scored high (3 examples, anonymous):`);
  const used = new Set<string>(), usedJob = new Set<string>();
  for (const p of pairs.sort((a, b) => b.s - a.s)) {
    if (used.size >= 3) break;
    if (used.has(p.w.key) || usedJob.has(p.d.key)) continue;
    used.add(p.w.key); usedJob.add(p.d.key);
    const q = scoreParts(p.w, p.d);
    console.log(`  ${p.s}: "${p.d.title}" (${p.d.country}${p.d.remote ? ", remote" : ""}) ← a worker with skills [${p.w.skills.slice(0, 6).join(", ") || "none given"}], ${p.w.experience || "years not given"}, ${p.w.country || "country not given"}${p.w.openTo.length ? `, open to ${p.w.openTo.join(" / ")}` : ""}: skills ${q.skills}${q.shared.length ? ` (${q.shared.join(", ")})` : ""} + category ${q.category} + place ${q.place} + experience ${q.experience}`);
  }
  if (!used.size) console.log("  none: no sample job has a worker at 60 or more");

  // 2. one count query: open board openings not seen for 7 days (the run closes these)
  const stale = await db.opening.count({ where: { source: "BOARD", closedAt: null, lastSeenAt: { lt: staleBefore(now) } } });
  console.log(`\nOpen board openings not seen for 7 days (closed by the next run): ${stale}`);

  // 3. one query for the boards named in the command
  const cos = await db.company.findMany({ where: { OR: BOARDS.map((name) => ({ name: { startsWith: name } })) }, select: { name: true, lastFetchHealth: true, lastFetchDetail: true, consecutiveFailures: true, pausedAt: true, lastFetchAt: true } });
  console.log(`\nBoards named in the command:`);
  for (const name of BOARDS) {
    const c = cos.find((x) => x.name.startsWith(name));
    console.log(c ? `  ${c.name}: ${c.lastFetchHealth} — ${c.lastFetchDetail ?? ""} · ${c.consecutiveFailures} failed in a row · ${c.pausedAt ? "PAUSED" : "not paused"} · last read ${c.lastFetchAt?.toISOString() ?? "never"}` : `  ${name}: not in the database`);
  }
  console.log(`\nDone in ${took()}`);
} catch (e) {
  console.error(`\nFailed: ${safeError(e)}`);
  code = 1;
} finally {
  await db.$disconnect();
}
process.exitCode = code;
