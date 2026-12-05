// RR-433 · Supply & Demand: the simple matching rules (explained on the admin page, word for word from RULES_TEXT).
// A worker fits an opening when the category is the same AND one of these is true:
//   - the worker's country is the opening's country;
//   - the worker is open to jobs abroad;
//   - the job is remote.
// Pure functions: tests/unit/supply-match.test.mts.

export type Demand = { key: string; kind: "opening" | "job"; title: string; company: string; location: string; country: string; category: string; remote: boolean; url: string | null; firstSeenAt?: Date };
export type Supply = { key: string; country: string; category: string; openTo: string[] };

export const RULES_TEXT = [
  "Same category (from the job title, and the worker's main skill).",
  "And one of: the worker lives in the job's country; or the worker is open to jobs abroad; or the job is remote.",
  "High demand, low supply: at least 10 openings and fewer than one worker for every 10 openings in that country and category.",
  "The Remote rows also count workers who are open to remote work; they still count in their own country too.", // RR-434
] as const;

const norm = (s: string) => s.trim().toLowerCase();

export function fits(w: Supply, d: Demand): boolean {
  if (!w.category || norm(w.category) !== norm(d.category)) return false;
  if (d.remote) return true;
  if (w.country && d.country && norm(w.country) === norm(d.country)) return true;
  return w.openTo.includes("Jobs abroad");
}

export const isGap = (openings: number, workers: number) => openings >= 10 && workers * 10 < openings;

export type Cell = { country: string; category: string; openings: number; workers: number; alsoCounted: number };

export const slotCountry = (country: string | null | undefined) => (country ?? "").trim() || "unknown";

/** RR-435 · the country rows a worker counts in for their category: their own country, and the Remote row too when they are open
 *  to remote work (RR-434). alsoCounted marks the Remote row of a worker who is also counted in their own country. */
export function workerSlots(s: Pick<Supply, "country"> & { openTo?: string[]; remote?: boolean | null }): { country: string; alsoCounted: boolean }[] {
  const own = slotCountry(s.country);
  const remoteToo = (s.openTo ?? []).includes("Remote jobs") || s.remote === true;
  return remoteToo && norm(own) !== "remote" ? [{ country: own, alsoCounted: false }, { country: "Remote", alsoCounted: true }] : [{ country: own, alsoCounted: false }];
}

/** is this worker counted in this country × category row? (the slot page lists exactly these workers) */
export const inSlot = (s: Pick<Supply, "country" | "category"> & { openTo?: string[]; remote?: boolean | null }, country: string, category: string) =>
  !!s.category && norm(s.category) === norm(category) && workerSlots(s).some((x) => norm(x.country) === norm(country));

/** is this job in this country × category row? */
export const jobInSlot = (d: Pick<Demand, "country" | "category">, country: string, category: string) => norm(slotCountry(d.country)) === norm(country) && d.category === category;

/** country × category: openings next to workers, biggest shortfall first. */
export function supplyDemand(demand: Pick<Demand, "country" | "category">[], supply: (Pick<Supply, "country" | "category"> & { openTo?: string[]; remote?: boolean | null })[]): Cell[] {
  const m = new Map<string, Cell>();
  const cell = (country: string, category: string) => {
    const k = `${norm(country)}\u0000${category}`;
    let x = m.get(k);
    if (!x) m.set(k, (x = { country, category, openings: 0, workers: 0, alsoCounted: 0 }));
    return x;
  };
  for (const d of demand) cell(slotCountry(d.country), d.category).openings++;
  for (const s of supply) {
    if (!s.category) continue;
    for (const x of workerSlots(s)) {
      const c = cell(x.country, s.category);
      c.workers++;
      if (x.alsoCounted) c.alsoCounted++;
    }
  }
  return [...m.values()].sort((a, b) => (b.openings - b.workers) - (a.openings - a.workers) || b.openings - a.openings || a.country.localeCompare(b.country));
}

export type CategoryRow = { category: string; jobs: number; workers: number; gap: number | null };

/** RR-435 · the category summary for all countries together, FROM the country table: jobs = the sum of its rows; workers = the
 *  sum of its rows less the Remote-row second counts (each worker once). Gap = jobs per worker. Largest number of jobs first. */
export function categorySummary(cells: Cell[]): CategoryRow[] {
  const m = new Map<string, CategoryRow>();
  for (const c of cells) {
    const r = m.get(c.category) ?? { category: c.category, jobs: 0, workers: 0, gap: null };
    r.jobs += c.openings;
    r.workers += c.workers - c.alsoCounted;
    m.set(c.category, r);
  }
  for (const r of m.values()) r.gap = r.workers ? Math.round((r.jobs / r.workers) * 10) / 10 : null;
  return [...m.values()].sort((a, b) => b.jobs - a.jobs || a.category.localeCompare(b.category));
}
