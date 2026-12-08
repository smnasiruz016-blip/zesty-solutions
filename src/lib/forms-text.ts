// RR-432 · every text of the two forms, WORD FOR WORD from the owner's Content Pack v1 (docs/content-pack-v1.md §1 and §2).
// The forms render these constants only; scripts/gates/form-text-gate.mts fails the build when one differs from the pack, and the
// live site proof checks the served pages. [Brackets] are details Saniha has not given yet: they stay visible.
// Notes in the pack that describe behaviour, not text ("shown only for on-site", "with a currency selector", "(opens almicv in a
// new tab; up to 3 free CVs)", the ☐ (required)/(optional) markers) are built as behaviour and are not printed.

import { LICENCE } from "./site-settings";

/** RR-436 · licence OFF (src/lib/site-settings.ts): no "On-site abroad" work type is offered (or accepted by the server, which
 * validates against these same options). The Content Pack keeps it for the day the licence arrives. */
export const ABROAD_WORK_TYPE = "On-site abroad";
export function workTypes<T extends string>(all: readonly T[]): readonly T[] {
  return LICENCE.on ? all : all.filter((o) => o !== ABROAD_WORK_TYPE);
}

/** §1 · Job categories (all roles, not only IT) */
export const CATEGORIES = [
  "Tech & IT",
  "Sales & Business Development",
  "Marketing",
  "HR & Recruitment",
  "Finance & Admin",
  "Customer Support",
  "Operations",
  "Healthcare",
  "Engineering & Trades",
  "Other",
] as const;

/** §2A · Company form — "Request talent" */
export const REQUEST = {
  heading: "Tell us who you need",
  subLine: "It takes about two minutes. A recruiter will get back to you soon.", // RR-436 point 9
  fields: {
    companyName: { label: "Company name" },
    contactName: { label: "Your name" },
    workEmail: { label: "Work email" },
    phone: { label: "Phone / WhatsApp (with country code)" },
    companyCountry: { label: "Company country" },
    roles: { label: 'Role(s) you need, e.g. "2 React developers"' },
    category: { label: "Category", options: CATEGORIES },
    headcount: { label: "How many people", options: ["1", "2–5", "6–10", "More than 10"] },
    workType: { label: "Work type", options: workTypes(["Remote", "On-site in Pakistan", "On-site abroad", "Hybrid"]) },
    jobLocation: { label: "Job location (city, country)" },
    startDate: { label: "Start date (optional)", options: ["As soon as possible", "Within a month", "Later"] },
    budget: { label: "Budget or salary range (optional)" },
    jobDescription: { label: "Job description (optional): paste it or attach a PDF/Word file" },
    heardFrom: { label: "How did you hear about us? (optional)", options: ["LinkedIn", "AlmiWorld", "Referral", "Google", "Other"] },
    consent: { label: "I agree that The Zesty Solutions may use these details to answer my hiring request." },
  },
  button: "Send request",
  success: "Thank you. We have your request. A recruiter will get back to you soon.", // RR-436 point 9
} as const;

/** §2B · Candidate form — "Apply" / "Send your CV" */
export const APPLY = {
  heading: "Apply in two minutes",
  subLine: "Free for you, always. Upload your CV in any format: PDF, Word, or a clear photo of a paper CV.",
  fields: {
    fullName: { label: "Full name" },
    phone: { label: "Phone / WhatsApp (with country code)" },
    email: { label: "Email (optional)" },
    location: { label: "Where do you live now? (city, country)" },
    category: { label: "Main skill / category", options: CATEGORIES },
    experience: { label: "Years of experience", options: ["0–1", "1–3", "3–5", "5–8", "8+"] },
    openTo: { label: "Open to (tick any)", options: ["Jobs in Pakistan", "Jobs abroad", "Remote jobs"] },
    cv: { label: "Your CV (PDF, DOC, DOCX, JPG or PNG; max 5 MB)" },
    expectedSalary: { label: "Expected salary (optional)" },
    consentKeep: { label: "Keep my CV for 6 months to match me with jobs. Share it with an employer only after asking me. I can ask you to delete it at any time." },
    talentPool: { label: "Keep me in your talent pool for 12 months." },
  },
  noCvLead: "No CV yet?",
  noCvLink: "Make one free on AlmiCV →",
  afterRead: "We read this from your CV. Please check it and fix anything that is wrong.",
  button: "Send my application",
  success: "Thank you. A recruiter will review your CV, and you will hear back from us either way.",
} as const;

/** the page/button names the RR-432 command gives (not in the Content Pack) */
export const NAMES = {
  requestTalent: "Request talent",
  sendCv: "Send your CV",
  manageLink: "Manage or delete my application",
  deleteMyData: "Delete my data", // the privacy notice (§3) names this link
} as const;

/** AlmiCV, where a candidate without a CV makes one free (opens in a new tab) */
export const ALMICV_URL = "https://almicv.almiworld.com/";

/** the currency selector next to the budget (§2A field 12) */
export const CURRENCIES = ["PKR", "USD", "AED", "SAR", "QAR", "EUR", "GBP"] as const;

/** pipeline statuses (RR-432 §6): new → reviewed → shortlisted → interview → placed / not selected */
export const STATUSES = ["NEW", "REVIEWED", "SHORTLISTED", "INTERVIEW", "PLACED", "NOT_SELECTED"] as const;
export type Status = (typeof STATUSES)[number];
export const statusLabel = (s: Status, kind: "application" | "request") =>
  ({ NEW: kind === "request" ? "New request" : "New", REVIEWED: "Reviewed", SHORTLISTED: "Shortlisted", INTERVIEW: "Interview", PLACED: "Placed", NOT_SELECTED: "Not selected" })[s];

/** §6 · Ready-made replies (the admin copies them; the system sends nothing) */
export const REPLIES = [
  { label: "Received", text: "Hi [Name], thank you for applying for [Job title] at The Zesty Solutions. We have your CV and will get back to you either way within [5 working days].", for: "application" },
  { label: "Shortlisted", text: "Hi [Name], good news: your profile is shortlisted for [Job title]. Can we call you on [day] to discuss the next step?", for: "application" },
  { label: "Not selected", text: "Hi [Name], thank you for your interest in [Job title]. This time the employer chose another candidate. With your permission, we will keep your CV for similar roles for 6 months.", for: "application" },
  { label: "Employer, request received", text: "Hi [Name], thank you for your hiring request for [Role]. We are on it and will share suitable profiles within [X days].", for: "request" },
] as const;
