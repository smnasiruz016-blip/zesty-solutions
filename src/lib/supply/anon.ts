// RR-434 · the anonymous profile card ("MPC marketing"): a candidate pitched to companies WITHOUT the name. The text is the
// owner's, word for word (text-rr434.ts ANON_CARD_LINES); [brackets] are filled from the record, and a missing item stays as
// [brackets] for Saniha to fill. NEVER in the card: the name or handle, an email, a phone number, a link, a photo, an employer
// name. Shown only for workers who may be shared: Apply-form candidates (they consented), Manual workers, and Hacker News
// workers who replied (status replied, shortlisted or placed). Gate: tests/unit/anon-card.test.mts (proven RED once).
import { ANON_CARD_LINES } from "./text-rr434";
import { yearsOf } from "./score";

export type CardWorker = {
  name: string;
  source: "APPLY" | "MANUAL" | "HACKER_NEWS";
  status: string;
  category: string;
  experience: string | null;
  country: string;
  openTo: string[];
  remote: boolean | null;
  skills: string[];
  email?: string | null;
  phone?: string | null;
  link?: string | null;
};

/** Hacker News people agreed to nothing: only once they replied (or later on) may their profile be pitched */
const HN_SHAREABLE = new Set(["REPLIED", "SHORTLISTED", "PLACED"]);
export function canShareCard(w: Pick<CardWorker, "source" | "status">): boolean {
  if (w.source === "APPLY" || w.source === "MANUAL") return true;
  return w.source === "HACKER_NEWS" && HN_SHAREABLE.has(w.status);
}

/** "remote / relocation / local only" from the worker's choices */
export function openToPhrase(w: Pick<CardWorker, "openTo" | "remote">): string | null {
  const parts: string[] = [];
  if (w.openTo.includes("Remote jobs") || w.remote === true) parts.push("remote");
  if (w.openTo.includes("Jobs abroad")) parts.push("relocation");
  if (parts.length) return parts.join(" / ");
  if (w.openTo.includes("Jobs in Pakistan")) return "local only";
  return null;
}

const CONTACTISH = /@|https?:|www\.|\.(com|net|org|io|dev|me|co|pk|ae)\b|\d{6,}|\+\d/i;

/** up to 6 skills, without anything that could identify or reach the person (a link, an email, a number, the name) */
export function safeSkills(w: Pick<CardWorker, "skills" | "name" | "email" | "phone" | "link">): string[] {
  const nameParts = w.name.toLowerCase().split(/[^a-z0-9]+/).filter((p) => p.length >= 3);
  const out: string[] = [];
  for (const raw of w.skills) {
    const s = raw.replace(/\s+/g, " ").trim().slice(0, 40);
    if (!s || CONTACTISH.test(s)) continue;
    const low = s.toLowerCase();
    if (nameParts.some((p) => low.includes(p))) continue;
    if ([w.email, w.phone, w.link].some((c) => c && low.includes(c.toLowerCase()))) continue;
    if (!out.some((o) => o.toLowerCase() === low)) out.push(s);
    if (out.length === 6) break;
  }
  return out;
}

/** the card's text; null when this worker may not be shared */
export function anonCard(w: CardWorker): string | null {
  if (!canShareCard(w)) return null;
  const years = yearsOf(w.experience);
  const yearsText = w.experience ? (/^\s*\d/.test(w.experience) ? w.experience.replace(/\s*years?\s*$/i, "").trim() : null) : null;
  const skills = safeSkills(w);
  const category = w.category && !CONTACTISH.test(w.category) ? w.category : null;
  const country = w.country && !CONTACTISH.test(w.country) ? w.country : null;
  const values: Record<string, string | null> = {
    "[Category]": category,
    "[Years]": years === null ? null : yearsText,
    "[Country]": country,
    "[remote / relocation / local only]": openToPhrase(w),
    "[up to 6 skills]": skills.length ? skills.join(", ") : null,
  };
  return ANON_CARD_LINES.map((line) => line.replace(/\[[^\]]+\]/g, (b) => values[b] ?? b)).join("\n");
}
