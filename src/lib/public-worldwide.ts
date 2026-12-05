// RR-433 · THE ONLY door from the Job Radar to the public site: "Jobs worldwide" and the "Live job market" numbers.
// Owner decision (5 Dec 2026): radar openings are real jobs, shown publicly when clearly labelled as the companies' own jobs.
// What may pass, and nothing else (scripts/gates/radar-isolation-gate.mts reads this file and fails the build otherwise):
//   - only openings still on the company's own job board (source BOARD, closedAt null, AND seen within the last 7 days — RR-435,
//     src/lib/radar/open.ts) with a link to the posting;
//   - per opening ONLY: title, company name, city/country, category (worked out from the title), the company's own link;
//   - for the counts: the opening's country fields, remote, firstSeenAt and baseline — counted here, never shown per opening.
// Never: the summary or any description, Saniha's notes, the company's sales status, manual leads, closed openings.
import { prisma } from "@/lib/prisma";
import { categoryOf, type Category } from "@/lib/radar/category";
import { openingCountry } from "@/lib/radar/country-name";
import { staleBefore } from "@/lib/radar/open";

export type PublicOpening = { title: string; company: string; place: string; country: string; category: Category; url: string };

export type MarketNumbers = {
  openings: number; // tracked today
  newThisWeek: number;
  byCountry: [string, number][]; // top 10
  byCategory: [string, number][];
};

const WEEK = 7 * 86_400_000;

async function readOpenOpenings(now: Date) {
  return prisma.opening.findMany({
    // the same rule as src/lib/radar/open.ts openBoardWhere, spelled out so the isolation gate can read it
    where: { source: "BOARD", closedAt: null, lastSeenAt: { gte: staleBefore(now) }, url: { not: null }, company: { active: true } },
    orderBy: { firstSeenAt: "desc" },
    select: { title: true, url: true, location: true, country: true, remote: true, firstSeenAt: true, baseline: true, company: { select: { name: true, country: true } } },
  });
}

/** null when no database is configured or it cannot be read (the page then says the list is not available). */
export async function readWorldwide(now = new Date()): Promise<{ openings: PublicOpening[]; numbers: MarketNumbers } | null> {
  if (!process.env.DATABASE_URL) return null;
  let rows: Awaited<ReturnType<typeof readOpenOpenings>>;
  try {
    rows = await readOpenOpenings(now);
  } catch (e) {
    console.error(`public-worldwide: database read failed (${(e as { name?: string }).name ?? "Error"} ${(e as { code?: string }).code ?? ""})`);
    return null;
  }
  const openings: PublicOpening[] = [];
  let newThisWeek = 0;
  const byCountry = new Map<string, number>();
  const byCategory = new Map<string, number>();
  for (const r of rows) {
    if (!r.url || !/^https?:\/\//i.test(r.url)) continue;
    const country = openingCountry({ country: r.country, location: r.location, remote: r.remote, companyCountry: r.company.country });
    const category = categoryOf(r.title);
    const place = r.location?.trim() || (r.remote ? "Remote" : country === "unknown" ? "" : country);
    openings.push({ title: r.title, company: r.company.name, place, country, category, url: r.url });
    if (!r.baseline && now.getTime() - r.firstSeenAt.getTime() < WEEK) newThisWeek++;
    byCountry.set(country, (byCountry.get(country) ?? 0) + 1);
    byCategory.set(category, (byCategory.get(category) ?? 0) + 1);
  }
  const sorted = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return {
    openings,
    numbers: { openings: openings.length, newThisWeek, byCountry: sorted(byCountry).filter(([c]) => c !== "unknown").slice(0, 10), byCategory: sorted(byCategory) },
  };
}
