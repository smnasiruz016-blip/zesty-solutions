// RR-434 · every new text of this round that the owner's command gives, WORD FOR WORD (docs/rr-434-command.md, a copy of
// C:\Projects\_handoffs\RR-434_zesty_radar_supply_plus.md). scripts/gates/rr434-text-gate.mts fails the build when one of these
// differs from the command, or when a page types its own copy instead of printing the constant. Short labels the command does
// not give (headings, column names) are listed in the RR-434 report for the owner's approval.

/** §5 · the anonymous profile card (MPC marketing). [Brackets] are filled from the record; a missing item stays as [brackets]. */
export const ANON_CARD_LINES = [
  "Candidate available — [Category]",
  "• [Years] years of experience",
  "• Based in [Country]; open to [remote / relocation / local only]",
  "• Skills: [up to 6 skills]",
  "Name and CV are shared only after the candidate agrees.",
] as const;
export const ANON = { make: "Make anonymous profile", copy: "Copy", useInEmail: "Use in company email" } as const;

/** §6 · Import workers */
export const IMPORT = {
  title: "Import workers",
  template: "Download template",
  importButton: "Import",
  save: "Save",
  note: "Only import people who gave their details to The Zesty Solutions themselves (for example, candidates who sent you their CV).",
  /** the columns the file's columns are matched to, in this order; the template has exactly these */
  columns: ["Name", "Email", "Phone/WhatsApp", "City", "Country", "Skill/Category", "Years of experience", "Open to (Pakistan / abroad / remote)", "Notes"],
} as const;

/** §7 · the referral line (Apply success screen and every Zesty job page). The user sends the link; the system sends nothing. */
export const REFERRAL = { line: "Know someone who is looking for work? Send them this link.", copy: "Copy link", whatsapp: "Share on WhatsApp" } as const;

/** §3 · "Call first", §4 · follow-up lists and the button on every worker */
export const CALL_FIRST = { title: "Call first", hardToFill: "hard to fill", burst: "hiring burst", fits: "fits our supply" } as const;
export const FOLLOW = { markContacted: "Mark contacted", followUp: "Follow up", deletedSoon: "Will be deleted soon" } as const;
/** §4 · the weekly summary on Overview (last 7 days) */
export const WEEKLY = ["new openings", "new workers", "contacts made", "replies", "placements"] as const;
