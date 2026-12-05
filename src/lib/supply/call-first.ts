// RR-434 · ADMIN ONLY. "Call first": the companies to call first, ranked by three signals, each shown on the page:
//   hard to fill    = openings still open 30 days or more after we first saw them;
//   hiring burst    = 5 or more new openings in the last 7 days;
//   fits our supply = openings where we already have at least one matching worker (src/lib/supply/match.ts fits).
// The ranking: more signals first, then more openings that fit our supply, then the bigger burst, then more hard-to-fill.
// Pure: tests/unit/call-first.test.mts. Never imported by a public page.

const DAY = 86_400_000;
export const HARD_DAYS = 30;
export const BURST_DAYS = 7;
export const BURST_MIN = 5;

export type CallOpening = { companyId: string; firstSeenAt: Date; baseline: boolean; fitting: number };
export type CallRow = { companyId: string; open: number; hardToFill: number; burst: number; fits: number; signals: ("hard" | "burst" | "fits")[] };

export function callFirst(openings: CallOpening[], now = new Date()): CallRow[] {
  const m = new Map<string, CallRow>();
  for (const o of openings) {
    let r = m.get(o.companyId);
    if (!r) m.set(o.companyId, (r = { companyId: o.companyId, open: 0, hardToFill: 0, burst: 0, fits: 0, signals: [] }));
    r.open++;
    const age = now.getTime() - o.firstSeenAt.getTime();
    if (age >= HARD_DAYS * DAY) r.hardToFill++;
    if (!o.baseline && age < BURST_DAYS * DAY) r.burst++; // a first fetch's openings are not "new"
    if (o.fitting > 0) r.fits++;
  }
  const rows = [...m.values()];
  for (const r of rows) {
    if (r.hardToFill > 0) r.signals.push("hard");
    if (r.burst >= BURST_MIN) r.signals.push("burst");
    if (r.fits > 0) r.signals.push("fits");
  }
  return rows
    .filter((r) => r.signals.length > 0)
    .sort((a, b) => b.signals.length - a.signals.length || b.fits - a.fits || b.burst - a.burst || b.hardToFill - a.hardToFill || a.companyId.localeCompare(b.companyId));
}
