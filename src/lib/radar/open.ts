// RR-435 · what "open" means for a radar opening — ONE definition, used by the daily run (to close openings), by the public
// pages (Jobs worldwide, Live numbers: src/lib/public-worldwide.ts spells out the same filter) and by the admin Supply & Demand
// (src/lib/supply/workers.ts):
//   - an opening is closed when it is missing from 2 successful FULL reads of its board in a row (MISSED_FULL_READS);
//   - an opening not seen for 7 days is closed, whatever the read type (a partial read, a paused or broken board): STALE_DAYS.
// The run writes closedAt; the readers also refuse an opening unseen for 7 days even before a run has closed it.
// Pure (constants and dates only): public pages may import it (scripts/gates/radar-isolation-gate.mts).

export const MISSED_FULL_READS = 2;
export const STALE_DAYS = 7;
const DAY = 86_400_000;

/** the last moment an opening may have been seen and still count as open */
export const staleBefore = (now: Date) => new Date(now.getTime() - STALE_DAYS * DAY);

/** board openings that count as open now (closedAt null AND seen within the last 7 days) */
export const openBoardWhere = (now: Date) => ({ source: "BOARD" as const, closedAt: null, lastSeenAt: { gte: staleBefore(now) } });

/** every opening that counts as open now: board openings as above; a manual lead (Saniha's own) until she closes it */
export const openWhere = (now: Date) => ({ closedAt: null, OR: [{ source: "MANUAL" as const }, { lastSeenAt: { gte: staleBefore(now) } }] });

/** board openings to close now because they were not seen for 7 days (optionally for one company) */
export const staleWhere = (now: Date, companyId?: string) => ({ source: "BOARD" as const, closedAt: null, lastSeenAt: { lt: staleBefore(now) }, ...(companyId ? { companyId } : {}) });
