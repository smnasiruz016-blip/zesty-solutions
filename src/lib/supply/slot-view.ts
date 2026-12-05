// RR-435 · one country × category slot, as its page shows it (src/app/admin/supply-demand/slot/page.tsx):
//   - the jobs of the slot (src/lib/supply/match.ts jobInSlot) grouped by company: number of jobs, newest job date; inside a
//     company the newest first; each job with its city and the workers who fit it (score 60+, from ALL workers);
//   - the workers of the slot (inSlot: the SAME rule as the country table's row), each with the best score over the slot's jobs
//     and their top 3 matching jobs.
// So the heading's numbers are the table row's numbers (tests/unit/supply-slots.test.mts). Pure: no database.
import { message, type Message } from "./contact";
import { inSlot, jobInSlot, type Demand } from "./match";
import { matchScore, workersWhoFit, type Scorable } from "./score";

/** the slot page of one country × category row */
export const slotHref = (country: string, category: string) => `/admin/supply-demand/slot?${new URLSearchParams({ country, category }).toString()}`;

export const cityOf = (d: Pick<Demand, "location" | "remote" | "country">) => d.location.split(",")[0]?.trim() || (d.remote ? "Remote" : d.country || "—");

/** up to 3 role titles, the top matching one first: "A", "A and B", "A, B and C" */
export function roleTitles(titles: string[]): string {
  const t = titles.slice(0, 3);
  return t.length <= 1 ? (t[0] ?? "") : `${t.slice(0, -1).join(", ")} and ${t[t.length - 1]}`;
}

export type SlotJob<D extends Demand> = { d: D; city: string; fit: { key: string; score: number }[] };
export type SlotCompany<D extends Demand> = { company: string; jobs: SlotJob<D>[]; newest: Date | null; fitting: number; roles: string[]; msg: Message };
export type SlotWorker<W> = { w: W; best: number; top: { key: string; title: string; company: string; city: string; score: number }[] };

export function slotView<D extends Demand, W extends Scorable & { key: string }>(demand: D[], workers: W[], country: string, category: string) {
  const jobs = demand.filter((d) => jobInSlot(d, country, category));
  const slotWorkers = workers.filter((w) => inSlot(w, country, category));
  const rows: SlotJob<D>[] = jobs.map((d) => ({ d, city: cityOf(d), fit: workersWhoFit(workers, d).map((x) => ({ key: x.item.key, score: x.score })) }));

  const byCompany = new Map<string, SlotJob<D>[]>();
  for (const r of rows) byCompany.set(r.d.company, [...(byCompany.get(r.d.company) ?? []), r]);
  const time = (r: SlotJob<D>) => r.d.firstSeenAt?.getTime() ?? 0;
  const companies: SlotCompany<D>[] = [...byCompany].map(([company, js]) => {
    const sorted = [...js].sort((a, b) => time(b) - time(a));
    const fitting = new Set(js.flatMap((r) => r.fit.map((f) => f.key))).size;
    // the role titles, the one with the most workers who fit first (then the most jobs of that title)
    const titles = new Map<string, { fit: number; n: number }>();
    for (const r of js) { const t = titles.get(r.d.title) ?? { fit: 0, n: 0 }; t.fit = Math.max(t.fit, r.fit.length); t.n++; titles.set(r.d.title, t); }
    const roles = [...titles].sort((a, b) => b[1].fit - a[1].fit || b[1].n - a[1].n || a[0].localeCompare(b[0])).map(([t]) => t).slice(0, 3);
    const msg = message("toCompany", null, { "Job title": roleTitles(roles), Company: company, Location: country, N: fitting || null });
    return { company, jobs: sorted, newest: sorted[0]?.d.firstSeenAt ?? null, fitting, roles, msg };
  }).sort((a, b) => b.jobs.length - a.jobs.length || (b.newest?.getTime() ?? 0) - (a.newest?.getTime() ?? 0) || a.company.localeCompare(b.company));

  const workerRows: SlotWorker<W>[] = slotWorkers.map((w) => {
    const scored = jobs.map((d) => ({ d, score: matchScore(w, d) })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
    return { w, best: scored[0]?.score ?? 0, top: scored.slice(0, 3).map(({ d, score }) => ({ key: d.key, title: d.title, company: d.company, city: cityOf(d), score })) };
  }).sort((a, b) => b.best - a.best);

  return { jobs: jobs.length, workers: slotWorkers.length, companies, workerRows };
}
