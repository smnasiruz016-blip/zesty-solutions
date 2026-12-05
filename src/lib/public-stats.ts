// RR-433 · the ONLY door from the workers (supply) to the public site: counts of candidates registered with us, by country and
// by category — and nothing at all until there are at least MIN_WORKERS_SHOWN of them. Counts only: this file reads the
// candidate tables through count()/groupBy() alone, never a row (scripts/gates/radar-isolation-gate.mts checks it; the
// threshold is proven by tests/db/supply.test.mts). "Registered with us" = candidates who sent the Apply form, and people
// Saniha added by hand; Hacker News posters did not register with us and are not counted here.
import { jobCountry } from "@/lib/job-country";
import { prisma } from "@/lib/prisma";
import { countryName } from "@/lib/radar/country-name";

export const MIN_WORKERS_SHOWN = 25;

export type WorkerNumbers = { total: number; byCountry: [string, number][]; byCategory: [string, number][] };

export async function readWorkerNumbers(): Promise<WorkerNumbers | null> {
  if (!process.env.DATABASE_URL) return null;
  try {
    const [apps, manual] = await Promise.all([
      prisma.application.groupBy({ by: ["location", "category"], _count: { _all: true } }),
      prisma.worker.groupBy({ by: ["country", "category"], where: { source: "MANUAL" }, _count: { _all: true } }),
    ]);
    const byCountry = new Map<string, number>();
    const byCategory = new Map<string, number>();
    let total = 0;
    const add = (country: string, category: string, n: number) => {
      total += n;
      const c = country || "Not given";
      byCountry.set(c, (byCountry.get(c) ?? 0) + n);
      byCategory.set(category, (byCategory.get(category) ?? 0) + n);
    };
    for (const g of apps) add(countryName(jobCountry(g.location)), g.category, g._count._all);
    for (const g of manual) add(countryName(g.country), g.category, g._count._all);
    if (total < MIN_WORKERS_SHOWN) return null;
    const sorted = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return { total, byCountry: sorted(byCountry).slice(0, 10), byCategory: sorted(byCategory) };
  } catch (e) {
    console.error(`public-stats: database read failed (${(e as { name?: string }).name ?? "Error"} ${(e as { code?: string }).code ?? ""})`);
    return null;
  }
}
