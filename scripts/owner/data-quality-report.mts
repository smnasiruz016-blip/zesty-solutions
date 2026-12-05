// OWNER ONLY · RR-434 · READ-ONLY data quality report of the open radar openings: the category shares ("Other" before → after a
// rule change is this report run before and after), and the country names the radar counts under, with every raw spelling
// that was merged into one name. Nothing is written to the database.
//   npx.cmd tsx scripts/owner/data-quality-report.mts
import { openOwnerDb, safeError } from "./owner-cli.mts";

const { db } = await openOwnerDb([]); // read-only, whatever the flags say
(globalThis as { prisma?: unknown }).prisma = db;
const { categoryOf } = await import("../../src/lib/radar/category.ts");
const { openingCountry } = await import("../../src/lib/radar/country-name.ts");

let code = 0;
try {
  const open = await db.opening.findMany({ where: { closedAt: null, source: "BOARD" }, select: { title: true, country: true, location: true, remote: true, company: { select: { country: true } } } });
  const n = open.length;
  const cats = new Map<string, number>();
  for (const o of open) cats.set(categoryOf(o.title), (cats.get(categoryOf(o.title)) ?? 0) + 1);
  const other = cats.get("Other") ?? 0;
  const { categoryOfBefore } = await import("./category-before-rr434.mts");
  const otherBefore = open.filter((o) => categoryOfBefore(o.title) === "Other").length;
  const pct = (x: number) => `${((100 * x) / Math.max(n, 1)).toFixed(1)}%`;
  console.log(`Open board openings: ${n}`);
  console.log(`"Other": before RR-434 ${otherBefore} of ${n} = ${pct(otherBefore)} → after ${other} of ${n} = ${pct(other)} (target under 8%)`);
  console.log(`By category: ${[...cats].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(" · ")}`);
  // country: which raw spellings ended up under each name
  const merged = new Map<string, Map<string, number>>();
  for (const o of open) {
    const name = openingCountry({ country: o.country, location: o.location, remote: o.remote, companyCountry: o.company.country });
    const raw = (o.country ?? "").trim();
    if (!raw) continue;
    const m = merged.get(name) ?? new Map<string, number>();
    m.set(raw, (m.get(raw) ?? 0) + 1);
    merged.set(name, m);
  }
  const countries = new Map<string, number>();
  for (const o of open) { const k = openingCountry({ country: o.country, location: o.location, remote: o.remote, companyCountry: o.company.country }); countries.set(k, (countries.get(k) ?? 0) + 1); }
  console.log(`Country names counted: ${countries.size}`);
  console.log(`By country: ${[...countries].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(" · ")}`);
  console.log(`Raw country spellings merged into one name (name ← spellings):`);
  for (const [name, m] of [...merged].sort((a, b) => a[0].localeCompare(b[0]))) if (m.size > 1 || !m.has(name)) console.log(`  ${name} ← ${[...m].map(([k, v]) => `"${k}" ${v}`).join(", ")}`);
} catch (e) {
  console.error(`\nFailed: ${safeError(e)}`);
  code = 1;
} finally {
  await db.$disconnect();
}
process.exitCode = code;
