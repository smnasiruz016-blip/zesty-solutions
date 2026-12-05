// OWNER ONLY · RR-435 · READ-ONLY report for the RR-435 report. Nothing is written to the database.
//   1. matching before → after on 10 sample jobs: before = the RR-433 category-only rule (src/lib/supply/match.ts fits),
//      after = "Workers who fit" (score 60+, src/lib/supply/score.ts); and 3 examples of why a worker scored high —
//      ANONYMOUS: skills, years, country and open-to only, never a name or a contact;
//   2. the openings the first RR-435 run will close: still marked open but not seen for 7 days;
//   3. the state of the boards named in the command (broken on the RR-434 run).
//   npx.cmd tsx scripts/owner/supply-v2-report.mts
import { openOwnerDb, safeError } from "./owner-cli.mts";

const { db } = await openOwnerDb([]); // read-only, whatever the flags say
(globalThis as { prisma?: unknown }).prisma = db;
const { listDemand, listWorkers } = await import("../../src/lib/supply/workers.ts");
const { fits } = await import("../../src/lib/supply/match.ts");
const { FIT_MIN, matchScore, scoreParts } = await import("../../src/lib/supply/score.ts");
const { staleBefore } = await import("../../src/lib/radar/open.ts");

const BOARDS = ["Binance", "OKX", "Invisible Technologies", "Toloka", "Hostaway"];
let code = 0;
try {
  const now = new Date();
  const [demand, workers] = await Promise.all([listDemand(now), listWorkers()]);
  console.log(`Open openings (RR-435 rule): ${demand.filter((d) => d.kind === "opening").length} · Zesty jobs: ${demand.filter((d) => d.kind === "job").length} · workers: ${workers.length}`);

  // 1. ten sample jobs: the jobs with the most workers under the old rule, one per title, spread over the categories
  const scored = demand.map((d) => ({ d, before: workers.filter((w) => fits(w, d)).length, after: workers.filter((w) => matchScore(w, d) >= FIT_MIN).length }));
  const picked: typeof scored = [];
  const seenTitle = new Set<string>(), perCat = new Map<string, number>();
  for (const x of [...scored].sort((a, b) => b.before - a.before || a.d.title.localeCompare(b.d.title))) {
    if (picked.length >= 10) break;
    if (seenTitle.has(x.d.title) || (perCat.get(x.d.category) ?? 0) >= 3) continue;
    seenTitle.add(x.d.title); perCat.set(x.d.category, (perCat.get(x.d.category) ?? 0) + 1); picked.push(x);
  }
  console.log(`\nMatching before (category only) → after (score ${FIT_MIN}+), 10 sample jobs:`);
  for (const x of picked) console.log(`  ${x.d.title} — ${x.d.company}, ${x.d.country} [${x.d.category}${x.d.remote ? ", remote" : ""}]: ${x.before} → ${x.after}`);
  const tot = scored.reduce((a, x) => ({ b: a.b + x.before, a: a.a + x.after }), { b: 0, a: 0 });
  console.log(`  All open jobs together: ${tot.b} worker-job pairs before → ${tot.a} after`);

  // 3 examples: the highest scores on three different jobs, by three different workers
  console.log(`\nWhy a worker scored high (3 examples, anonymous):`);
  const used = new Set<string>(), usedJob = new Set<string>();
  const pairs: { w: (typeof workers)[number]; d: (typeof demand)[number]; s: number }[] = [];
  for (const x of picked) for (const w of workers) { const s = matchScore(w, x.d); if (s >= FIT_MIN) pairs.push({ w, d: x.d, s }); }
  for (const p of pairs.sort((a, b) => b.s - a.s)) {
    if (used.size >= 3) break;
    if (used.has(p.w.key) || usedJob.has(p.d.key)) continue;
    used.add(p.w.key); usedJob.add(p.d.key);
    const q = scoreParts(p.w, p.d);
    console.log(`  ${p.s}: "${p.d.title}" (${p.d.country}${p.d.remote ? ", remote" : ""}) ← a worker with skills [${p.w.skills.slice(0, 6).join(", ") || "none given"}], ${p.w.experience || "years not given"}, ${p.w.country || "country not given"}${p.w.openTo.length ? `, open to ${p.w.openTo.join(" / ")}` : ""}: skills ${q.skills}${q.shared.length ? ` (${q.shared.join(", ")})` : ""} + category ${q.category} + place ${q.place} + experience ${q.experience}`);
  }

  // 2. what the first run closes by the 7-day rule
  const stale = await db.opening.count({ where: { source: "BOARD", closedAt: null, lastSeenAt: { lt: staleBefore(now) } } });
  const markedOpen = await db.opening.count({ where: { source: "BOARD", closedAt: null } });
  console.log(`\nBoard openings marked open: ${markedOpen} · of them not seen for 7 days (closed by the first RR-435 run): ${stale}`);

  // 3. the boards named in the command
  console.log(`\nBoards named in the command:`);
  for (const name of BOARDS) {
    const c = await db.company.findFirst({ where: { name: { startsWith: name } }, select: { name: true, ats: true, boardToken: true, lastFetchHealth: true, lastFetchDetail: true, consecutiveFailures: true, lastFetchAt: true, nextFetchAfter: true } });
    console.log(c ? `  ${c.name} (${c.ats}:${c.boardToken}): ${c.lastFetchHealth} — ${c.lastFetchDetail ?? ""} · ${c.consecutiveFailures} failed in a row · last read ${c.lastFetchAt?.toISOString() ?? "never"} · next try ${c.nextFetchAfter?.toISOString() ?? "next run"}` : `  ${name}: not in the database`);
  }
} catch (e) {
  console.error(`\nFailed: ${safeError(e)}`);
  code = 1;
} finally {
  await db.$disconnect();
}
process.exitCode = code;
