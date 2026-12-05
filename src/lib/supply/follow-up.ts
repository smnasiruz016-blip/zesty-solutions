// RR-434 · ADMIN ONLY. Pure lists for the "Follow up" page and the weekly summary on Overview. Nothing is sent: these are
// reminders for Saniha. Never imported by a public page (scripts/gates/radar-isolation-gate.mts).
//   Follow up            = workers and companies marked contacted 5 or more days ago, with no reply since;
//   Will be deleted soon = Hacker News workers still at "new" whose 30-day limit (src/lib/intake/retention.ts) ends within 7 days.
import { HN_UNCONTACTED_DAYS } from "./workers";

const DAY = 86_400_000;
export const FOLLOW_UP_DAYS = 5;
export const DELETE_WARNING_DAYS = 7;

type W = { status: string; source: string; contactedAt: Date | null; repliedAt: Date | null; createdAt: Date };
type C = { status: string; contactedAt: Date | null };

/** a worker contacted ≥ 5 days ago who has not replied (still "contacted", no reply date) */
export function needsFollowUp(w: W, now = new Date()): boolean {
  return w.status === "CONTACTED" && !w.repliedAt && !!w.contactedAt && now.getTime() - w.contactedAt.getTime() >= FOLLOW_UP_DAYS * DAY;
}

/** a company marked contacted ≥ 5 days ago and still at "contacted" (no reply: not a client, not "not now") */
export function companyNeedsFollowUp(c: C, now = new Date()): boolean {
  return c.status === "CONTACTED" && !!c.contactedAt && now.getTime() - c.contactedAt.getTime() >= FOLLOW_UP_DAYS * DAY;
}

/** the day a Hacker News worker still at "new" is deleted, or null when the rule does not apply */
export function hnDeleteDate(w: W): Date | null {
  return w.source === "HACKER_NEWS" && w.status === "NEW" ? new Date(w.createdAt.getTime() + HN_UNCONTACTED_DAYS * DAY) : null;
}

/** deleted within the next 7 days (soonest first) */
export function deletedSoon<T extends W>(rows: T[], now = new Date()): { item: T; deleteOn: Date }[] {
  const until = now.getTime() + DELETE_WARNING_DAYS * DAY;
  return rows
    .map((item) => ({ item, deleteOn: hnDeleteDate(item) }))
    .filter((x): x is { item: T; deleteOn: Date } => !!x.deleteOn && x.deleteOn.getTime() <= until)
    .sort((a, b) => a.deleteOn.getTime() - b.deleteOn.getTime());
}

type Dates = { contactedAt: Date | null; repliedAt: Date | null; placedAt: Date | null };
/** the dates to set when a worker's status changes: the FIRST day each step was reached is kept (a later change never moves it) */
export function statusDates(status: string, before: Dates | null, now = new Date()): Partial<Dates> {
  const out: Partial<Dates> = {};
  const reached = ["CONTACTED", "REPLIED", "SHORTLISTED", "PLACED"].indexOf(status);
  if (reached >= 0 && !before?.contactedAt) out.contactedAt = now;
  if (reached >= 1 && !before?.repliedAt) out.repliedAt = now;
  if (status === "PLACED" && !before?.placedAt) out.placedAt = now;
  return out;
}

export const daysAgo = (d: Date, now = new Date()) => Math.floor((now.getTime() - d.getTime()) / DAY);
export const weekAgo = (now = new Date()) => new Date(now.getTime() - 7 * DAY);
