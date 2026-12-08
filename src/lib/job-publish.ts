// RR-432a · THE rule for publishing a job on the public site (spec: no job is public without a closing date). The admin's
// Publish action asks this function and saves nothing when it answers with a problem. Proven RED/GREEN:
// tests/unit/job-publish.test.mts (the rule) and scripts/gates/publish-gate.mts (Publish asks it before it saves, and nothing
// else in the code ever sets a job PUBLISHED).

export type PublishInput = { title: string; location: string; closingDate: Date | null; employer?: string; description?: string };

// RR-436 fix (owner, 8 Dec 2026): a job shown as "Zesty's client" never carries the client's contact — no email address and no
// outside link (website, careers page, lnkd.in). Candidates apply through Zesty: "Apply with Zesty using the button on this page."
// Zesty's own jobs ("The Zesty Solutions") may keep hiring@thezestysolutions.com. Proven RED/GREEN: tests/unit/job-publish.test.mts,
// scripts/gates/publish-gate.mts (Publish and Save ask this rule) and scripts/proof/gate-sabotage.mts.
export const CLIENT_EMPLOYER = "Zesty's client";
export const CLIENT_HOW_TO_APPLY = "Apply with Zesty using the button on this page.";
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+/;
const LINK = /\bhttps?:\/\/|\bwww\.|\blnkd\.in\b|\b[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|net|org|io|ai|co|pk|uk|us|ae|sa|qa|de|eu|dev|app|info|biz|me|in|ly|gl|link|jobs|careers)\b(?![-.]?\w)/i;

/** null when the job is not a client's or carries no client contact; otherwise the reason, shown to staff. */
export function clientContactProblem(job: { employer?: string; title?: string; location?: string; description?: string }): string | null {
  if ((job.employer ?? "").trim() !== CLIENT_EMPLOYER) return null;
  const text = [job.title, job.location, job.description].filter(Boolean).join("\n");
  const found = text.match(EMAIL)?.[0] ?? text.match(LINK)?.[0];
  return found ? `A job for «${CLIENT_EMPLOYER}» may not contain an email address or an outside link (found «${found}»). Candidates apply with Zesty.` : null;
}

/** null when the job may go public now; otherwise the reason, shown to staff. */
export function publishProblem(job: PublishInput, employerConfirmed: boolean, now = new Date()): string | null {
  const startOfToday = new Date(now);
  startOfToday.setUTCHours(0, 0, 0, 0);
  if (!job.title.trim() || !job.location.trim()) return "Title and location are needed to publish.";
  if (!job.closingDate || Number.isNaN(job.closingDate.getTime())) return "Every public job needs a closing date: add one, then publish.";
  if (job.closingDate < startOfToday) return "Every public job needs a closing date that has not passed.";
  const contact = clientContactProblem(job);
  if (contact) return contact;
  if (!employerConfirmed) return "Tick «The employer confirmed this job to us» to publish.";
  return null;
}
