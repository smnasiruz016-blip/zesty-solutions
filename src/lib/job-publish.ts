// RR-432a · THE rule for publishing a job on the public site (spec: no job is public without a closing date). The admin's
// Publish action asks this function and saves nothing when it answers with a problem. Proven RED/GREEN:
// tests/unit/job-publish.test.mts (the rule) and scripts/gates/publish-gate.mts (Publish asks it before it saves, and nothing
// else in the code ever sets a job PUBLISHED).

export type PublishInput = { title: string; location: string; closingDate: Date | null };

/** null when the job may go public now; otherwise the reason, shown to staff. */
export function publishProblem(job: PublishInput, employerConfirmed: boolean, now = new Date()): string | null {
  const startOfToday = new Date(now);
  startOfToday.setUTCHours(0, 0, 0, 0);
  if (!job.title.trim() || !job.location.trim()) return "Title and location are needed to publish.";
  if (!job.closingDate || Number.isNaN(job.closingDate.getTime())) return "Every public job needs a closing date: add one, then publish.";
  if (job.closingDate < startOfToday) return "Every public job needs a closing date that has not passed.";
  if (!employerConfirmed) return "Tick «The employer confirmed this job to us» to publish.";
  return null;
}
