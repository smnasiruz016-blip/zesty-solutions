// RR-433 · Supply & Demand: the simple matching rules (explained on the admin page, word for word from RULES_TEXT).
// A worker fits an opening when the category is the same AND one of these is true:
//   - the worker's country is the opening's country;
//   - the worker is open to jobs abroad;
//   - the job is remote.
// Pure functions: tests/unit/supply-match.test.mts.

export type Demand = { key: string; kind: "opening" | "job"; title: string; company: string; location: string; country: string; category: string; remote: boolean; url: string | null };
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

export type Cell = { country: string; category: string; openings: number; workers: number };

/** country × category: openings next to workers, biggest shortfall first. */
export function supplyDemand(demand: Pick<Demand, "country" | "category">[], supply: (Pick<Supply, "country" | "category"> & { openTo?: string[]; remote?: boolean | null })[]): Cell[] {
  const m = new Map<string, Cell>();
  const cell = (country: string, category: string) => {
    const c = country || "unknown";
    const k = `${c}\u0000${category}`;
    let x = m.get(k);
    if (!x) m.set(k, (x = { country: c, category, openings: 0, workers: 0 }));
    return x;
  };
  for (const d of demand) cell(d.country, d.category).openings++;
  for (const s of supply) {
    cell(s.country, s.category).workers++;
    // RR-434: a worker open to remote work also counts in the Remote row of the category (and still in their own country)
    const remoteToo = (s.openTo ?? []).includes("Remote jobs") || s.remote === true;
    if (remoteToo && norm(s.country) !== "remote") cell("Remote", s.category).workers++;
  }
  return [...m.values()].sort((a, b) => (b.openings - b.workers) - (a.openings - a.workers) || b.openings - a.openings || a.country.localeCompare(b.country));
}
