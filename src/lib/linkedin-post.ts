// RR-436 point 11 · the daily LinkedIn post: Content Pack §5's template (WORD FOR WORD, checked by
// scripts/gates/rr436-text-gate.mts against docs/content-pack-v1.md), filled from Zesty jobs that are published and still open.
// Rules (§5): only jobs confirmed today or still open; 1 to 5 jobs per post; NO post on a day with no confirmed jobs; never invent
// numbers. The admin page copies the text; nothing is posted by the system. Pure: no database.
import { cityOrRemote } from "./job-text";

export const LINKEDIN_TEMPLATE = `We're hiring! [N] new role(s) at The Zesty Solutions:

🔹 [Job title] — [City/Remote] ([Work type])
🔹 [Job title] — [City/Remote] ([Work type])

✅ Employer-confirmed roles
✅ No fee to apply, ever

Apply here: [short job link]
Know someone who fits? Tag them below.

#Hiring #Jobs #TheZestySolutions #[Category] #[City]Jobs`;

export const ALMIWORLD_FIRST_LINE = "Via our partner The Zesty Solutions:";
export const MAX_JOBS = 5;

export type PostJob = { id: string; title: string; location: string; workMode: string; category: string };

const tag = (s: string) => s.replace(/&/g, " ").split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join("");

/** the filled post, or null when there is no job (no post on such a day). At most MAX_JOBS jobs, in the order given. */
export function linkedinPost(jobs: PostJob[], siteUrl: string, opts: { almiworld?: boolean } = {}): string | null {
  const use = jobs.slice(0, MAX_JOBS);
  if (use.length === 0) return null;
  const [head, , lineTpl, , ...rest] = LINKEDIN_TEMPLATE.split("\n");
  const n = use.length;
  const first = head.replace("[N]", String(n)).replace("role(s)", n === 1 ? "role" : "roles");
  const lines = use.map((j) => lineTpl.replace("[Job title]", j.title).replace("[City/Remote]", cityOrRemote(j.location, j.workMode)).replace("[Work type]", j.workMode));
  const link = n === 1 ? `${siteUrl}/jobs/${use[0].id}` : `${siteUrl}/#jobs`;
  const cats = [...new Set(use.map((j) => `#${tag(j.category)}`))].join(" ");
  const cities = [...new Set(use.map((j) => `#${tag(cityOrRemote(j.location, j.workMode))}Jobs`))].join(" ");
  const tail = rest.join("\n").replace("[short job link]", link).replace("#[Category]", cats).replace("#[City]Jobs", cities);
  const body = [first, "", ...lines, "", tail].join("\n");
  return opts.almiworld ? `${ALMIWORLD_FIRST_LINE}\n${body}` : body;
}
