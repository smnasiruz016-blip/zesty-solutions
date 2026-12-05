// RR-434 · the match score, 0–100, instead of yes/no. Explained on the pages, word for word from SCORE_TEXT.
//   Category (the main weight)  60  the same category; another category scores 0 overall (it never fits)
//   Place                       25  same country, or a remote job and a worker open to remote work
//                               15  a remote job (the worker did not say), or a worker open to jobs abroad
//                                0  none of these: the opening does not fit (score 0), as in the RR-433 rules
//   Experience                  15  5+ years · 12 for 3–5 · 8 for 1–3 · 4 under a year · 6 when we do not know
// A score above 0 is exactly an RR-433 "fit" (src/lib/supply/match.ts fits); lists sort by the score, highest first.
import type { Demand, Supply } from "./match";

export type Scorable = Supply & { remote?: boolean | null; experience?: string | null };

export const SCORE_TEXT = [
  "Score 0–100. Category is the main weight: the same category gives 60 points; another category means no match.",
  "Place, up to 25: the same country, or a remote job for a worker open to remote work (25); a remote job, or a worker open to jobs abroad (15).",
  "Experience, up to 15: 5+ years 15 · 3–5 years 12 · 1–3 years 8 · under a year 4 · not known 6.",
] as const;

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

/** the first number of "3–5 years", "8+", "0–1", "5 years" … or null */
export function yearsOf(experience: string | null | undefined): number | null {
  const m = /(\d+(?:\.\d+)?)/.exec(experience ?? "");
  return m ? Number(m[1]) : null;
}

export const opensToRemote = (w: Pick<Scorable, "openTo" | "remote">) => w.openTo.includes("Remote jobs") || w.remote === true;

export function placePoints(w: Scorable, d: Pick<Demand, "country" | "remote">): number {
  if (w.country && d.country && norm(w.country) === norm(d.country)) return 25;
  if (d.remote) return opensToRemote(w) ? 25 : 15;
  return w.openTo.includes("Jobs abroad") ? 15 : 0;
}

export function experiencePoints(experience: string | null | undefined): number {
  const y = yearsOf(experience);
  if (y === null) return 6;
  if (y >= 5) return 15;
  if (y >= 3) return 12;
  if (y >= 1) return 8;
  return 4;
}

export function matchScore(w: Scorable, d: Pick<Demand, "category" | "country" | "remote">): number {
  if (!w.category || norm(w.category) !== norm(d.category)) return 0;
  const place = placePoints(w, d);
  if (!place) return 0;
  return 60 + place + experiencePoints(w.experience);
}

/** the items with a score above 0, highest first (ties: the order they came in) */
export function byScore<T>(items: T[], score: (x: T) => number): { item: T; score: number }[] {
  return items.map((item, i) => ({ item, score: score(item), i })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score || a.i - b.i).map(({ item, score }) => ({ item, score }));
}
