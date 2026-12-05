// RR-435 · the REAL match score, 0–100 (replaces the RR-434 category-only score). Explained on the pages, word for word from
// SCORE_TEXT. A worker "fits" a job at FIT_MIN (60) or more; "Workers who fit" counts and lists only those, highest first.
//   Skills   up to 50  the job title's skill words found in the worker's skills: 2 or more → 50, one → 35, none → 0.
//                      RR-435b (owner, 6 Dec): NO points without a shared skill (the old "cannot be compared → 20" let every
//                      worker of a slot reach 63 on titles like "TradFi Solutions Expert"). Without a shared skill the most is
//                      0 + 20 + 15 + 15 = 50, so a worker never fits a job without at least one shared skill.
//                      Skill words: the worker's own skills; the IT keywords (src/lib/radar/keywords.ts) and a keyword list for
//                      each other category (CATEGORY_KEYWORDS below); and the title's own words (not GENERIC or TITLE_STOP).
//   Category    20     the same category (from the job title, and the worker's main skill)
//   Place       15     the same country, or a remote job for a worker open to remote work; 10 for a remote job, or a worker
//                      open to jobs abroad; NONE of these → the worker cannot take the job: score 0
//   Experience  15     years against the seniority words of the title (junior, senior, lead, staff, head): 15 when they suit,
//                      less when they do not; 8 when we do not know the years
// Pure functions: tests/unit/supply-fit.test.mts.
import { DEFAULT_IT_KEYWORDS } from "@/lib/radar/keywords";
import type { Demand, Supply } from "./match";

export const FIT_MIN = 60;

export type Scorable = Supply & { remote?: boolean | null; experience?: string | null; skills?: string[] };
export type ScoreJob = Pick<Demand, "title" | "category" | "country" | "remote">;

export const SCORE_TEXT = [
  "Score 0–100. A worker fits a job at 60 or more; only those are counted in \"Workers who fit\".",
  "Skills, up to 50: the skills and words of the job title that the worker also has in their skills — two or more 50, one 35, none 0. Without at least one shared skill a worker cannot reach 60, so never fits.",
  "Category, 20: the same category as the job.",
  "Place, up to 15: the same country, or a remote job for a worker open to remote work (15); a remote job, or a worker open to jobs abroad (10). A worker who can take neither scores 0.",
  "Experience, up to 15: the worker's years against the job's level (junior, senior, lead, staff, head) — 15 when they suit, less when they do not, 8 when we do not know.",
] as const;

/** sensible skill words for the categories other than Tech & IT (Tech & IT uses the radar's IT keywords) */
export const CATEGORY_KEYWORDS: Record<string, readonly string[]> = {
  "Sales & Business Development": ["sales", "account executive", "account manager", "business development", "bdr", "sdr", "partnerships", "b2b", "saas", "crm", "salesforce", "hubspot", "lead generation", "key account", "inside sales", "field sales", "telesales"],
  Marketing: ["marketing", "seo", "sem", "ppc", "content", "copywriting", "social media", "brand", "growth", "performance marketing", "email marketing", "digital marketing", "google ads", "campaign", "community"],
  "Finance & Admin": ["accountant", "accounting", "finance", "financial", "audit", "tax", "payroll", "bookkeeping", "controller", "treasury", "fp&a", "excel", "sap", "quickbooks", "admin", "administrative", "office", "compliance", "aml", "kyc", "legal"],
  Operations: ["operations", "logistics", "supply chain", "procurement", "warehouse", "fleet", "dispatch", "inventory", "project management", "project manager", "program", "coordinator", "planning"],
  "Customer Support": ["customer support", "customer service", "customer success", "support", "helpdesk", "help desk", "call center", "zendesk", "chat", "onboarding", "technical support"],
  "HR & Recruitment": ["recruiter", "recruitment", "talent acquisition", "hr", "human resources", "people", "sourcing", "payroll", "onboarding", "learning", "training"],
  "Engineering & Trades": ["mechanical", "electrical", "civil", "technician", "maintenance", "hvac", "autocad", "construction", "electrician", "plumber", "welder", "site engineer", "manufacturing", "quality"],
  Healthcare: ["nurse", "nursing", "doctor", "physician", "pharmacist", "caregiver", "medical", "clinical", "dental", "physiotherapist", "laboratory", "radiology"],
};

/** words too general to show a skill (a title "Software Engineer" says nothing about the worker's skills) */
const GENERIC = new Set(["engineer", "engineering", "developer", "software", "programmer", "architect", "it", "manager", "specialist", "associate", "analyst", "lead", "senior", "junior", "staff", "head", "intern", "officer", "executive", "consultant", "coordinator", "assistant", "director", "remote", "team", "the", "and"]);

/** lower case, ".js" dropped (Node.js = node), separators to spaces; padded so " word " finds whole words */
export const clean = (s: string) => ` ${s.toLowerCase().replace(/\.js\b/g, "").replace(/[^a-z0-9+#.&]+/g, " ").replace(/\s+/g, " ").trim()} `;
/** RR-435b: title words that say nothing about a skill (only used for the title's own words) */
const TITLE_STOP = new Set(["solutions", "solution", "expert", "experts", "emea", "apac", "latam", "americas", "global", "regional", "principal", "member", "technical", "for", "with", "from", "new", "based", "full", "time", "part", "contract", "hybrid", "onsite", "level", "mid", "chief", "trainee", "graduate", "internship", "vice", "president", "group", "general", "business", "partner", "manager", "management"]);
const ownWords = (t: string) => [...new Set(t.trim().split(" ").filter((x) => x.length >= 3 && !/^\d+$/.test(x) && !GENERIC.has(x) && !TITLE_STOP.has(x)))];
const KEYWORDS = [...new Set([...DEFAULT_IT_KEYWORDS, ...Object.values(CATEGORY_KEYWORDS).flat()].map((k) => clean(k).trim()).filter((k) => k && !GENERIC.has(k)))];

export type Level = "junior" | "mid" | "senior" | "lead";
export function levelOf(title: string): Level {
  const t = clean(title);
  if (/ (intern|internship|trainee|graduate|junior|jr|entry level|entry) /.test(t)) return "junior";
  if (/ (head|director|vp|vice president|chief|principal|staff|lead) /.test(t)) return "lead";
  if (/ (senior|sr) /.test(t)) return "senior";
  return "mid";
}

type Prepared = { t: string; words: string[]; own: string[]; level: Level };
const prepCache = new Map<string, Prepared>();
function prep(title: string): Prepared {
  let p = prepCache.get(title);
  if (!p) {
    if (prepCache.size > 50_000) prepCache.clear();
    const t = clean(title);
    p = { t, words: KEYWORDS.filter((k) => t.includes(` ${k} `)), own: ownWords(t), level: levelOf(title) };
    prepCache.set(title, p);
  }
  return p;
}
const skillCache = new WeakMap<string[], string[]>();
function skillsOf(w: Scorable): string[] {
  const s = w.skills ?? [];
  let c = skillCache.get(s);
  if (!c) { c = s.map((x) => clean(x)).filter((x) => x.trim().length >= 2); skillCache.set(s, c); }
  return c;
}

/** the skills the title asks for that the worker has (whole words) */
export function sharedSkills(w: Scorable, title: string): string[] {
  const p = prep(title);
  const mine = skillsOf(w);
  const out = new Set<string>();
  for (const s of mine) { const k = s.trim(); if (!GENERIC.has(k) && p.t.includes(s)) out.add(k); }
  for (const k of p.words) if (mine.some((s) => s.includes(` ${k} `))) out.add(k);
  // RR-435b: the title's own words ("Infrastructure", "Kotlin" …), not again when already part of a shared phrase ("supply chain")
  for (const k of p.own) if (![...out].some((x) => ` ${x} `.includes(` ${k} `)) && mine.some((s) => s.includes(` ${k} `))) out.add(k);
  return [...out];
}

export function skillPoints(w: Scorable, title: string): number {
  const shared = sharedSkills(w, title).length;
  if (shared >= 2) return 50;
  if (shared === 1) return 35;
  return 0; // RR-435b: no shared skill, no points — also when the worker gave no skills or the title names none we know
}

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

/** the first number of "3–5 years", "8+", "0–1", "5 years" … or null */
export function yearsOf(experience: string | null | undefined): number | null {
  const m = /(\d+(?:\.\d+)?)/.exec(experience ?? "");
  return m ? Number(m[1]) : null;
}

export const opensToRemote = (w: Pick<Scorable, "openTo" | "remote">) => w.openTo.includes("Remote jobs") || w.remote === true;

export function placePoints(w: Scorable, d: Pick<Demand, "country" | "remote">): number {
  if (w.country && d.country && norm(w.country) === norm(d.country)) return 15;
  if (d.remote) return opensToRemote(w) ? 15 : 10;
  return w.openTo.includes("Jobs abroad") ? 10 : 0;
}

export function experiencePoints(experience: string | null | undefined, level: Level = "mid"): number {
  const y = yearsOf(experience);
  if (y === null) return 8;
  if (level === "junior") return y <= 2 ? 15 : y <= 4 ? 8 : 4;
  if (level === "senior") return y >= 5 ? 15 : y >= 3 ? 8 : 0;
  if (level === "lead") return y >= 8 ? 15 : y >= 5 ? 8 : 0;
  return y >= 2 && y <= 8 ? 15 : y >= 1 ? 10 : 4;
}

export type ScoreParts = { skills: number; category: number; place: number; experience: number; total: number; shared: string[] };

/** the score with its parts (to explain why a worker scored high) */
export function scoreParts(w: Scorable, d: ScoreJob): ScoreParts {
  const place = placePoints(w, d);
  if (!place) return { skills: 0, category: 0, place: 0, experience: 0, total: 0, shared: [] };
  const skills = skillPoints(w, d.title);
  const category = w.category && norm(w.category) === norm(d.category) ? 20 : 0;
  const experience = experiencePoints(w.experience, prep(d.title).level);
  return { skills, category, place, experience, total: skills + category + place + experience, shared: sharedSkills(w, d.title) };
}

export function matchScore(w: Scorable, d: ScoreJob): number {
  if (!placePoints(w, d)) return 0; // cheap first: most workers cannot take most jobs
  return scoreParts(w, d).total;
}

export const fitsJob = (w: Scorable, d: ScoreJob) => matchScore(w, d) >= FIT_MIN;

/** the items scoring at least `min` (default: above 0), highest first (ties: the order they came in) */
export function byScore<T>(items: T[], score: (x: T) => number, min = 1): { item: T; score: number }[] {
  return items.map((item, i) => ({ item, score: score(item), i })).filter((x) => x.score >= min).sort((a, b) => b.score - a.score || a.i - b.i).map(({ item, score }) => ({ item, score }));
}

/** "Workers who fit": only workers scoring 60 or more, highest first */
export const workersWhoFit = <W extends Scorable>(workers: W[], d: ScoreJob) => byScore(workers, (w) => matchScore(w, d), FIT_MIN);
