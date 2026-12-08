// RR-436 · THE settings file for the public site's switches (owner + Saniha decisions, 8 Dec 2026).
//
// 1. LICENCE — the OEP (overseas employment promoter) licence is NOT held yet, so it is OFF. While it is off, no page shows a
//    licence number or a licence claim, the company form offers no "On-site abroad" work type, and the candidate form's
//    "Jobs abroad" tick is a preference only, with a note. When the licence arrives: set on: true and the number, in one commit.
//    scripts/gates/rr436-text-gate.mts and the live site proof check both states' rules.
// 2. STATS — the stat strip under the hero. Each item can be switched off here; an item that is off never renders
//    (visibleStats() is the only way the home page reads them; tests/unit/rr436.test.mts and the text gate prove it).
//    "Reply within 48 hours" and "[N] people placed" stay OFF until the owner confirms them (and gives N).

export const LICENCE = {
  on: false,
  /** the licence number, shown only when on is true */
  number: "",
} as const;

export type Stat = {
  id: string;
  /** the text, word for word from the RR-436 command; a leading number ("98", "1") is counted up on screen */
  label: string;
  /** a small note under the item, if any */
  note?: string;
  on: boolean;
};

export const STATS: readonly Stat[] = [
  { id: "filled", label: "98% of roles filled since 2024", note: "Roles our team took on, since 2024", on: true },
  { id: "replacement", label: "1 free replacement within 3 weeks", on: true },
  { id: "first-week", label: "Candidates from the first week", on: true },
  { id: "no-fee", label: "No fee for job seekers", on: true },
  { id: "reply", label: "Reply within 48 hours", on: false },
  { id: "placed", label: "[N] people placed", on: false },
];

/** the only way a page reads the stat strip: an item switched off never renders */
export function visibleStats(stats: readonly Stat[] = STATS): Stat[] {
  return stats.filter((s) => s.on === true);
}
