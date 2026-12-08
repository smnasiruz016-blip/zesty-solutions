// RR-432a · the owner's two data loads, as functions (tests/db/owner-loads.test.mts runs them on a throwaway database):
//   loadStarter    → the Job Radar starter list (scripts/owner/radar-starter-list.mts) into Company, status PROSPECT;
//   loadDraftJobs  → Saniha's jobs from her own LinkedIn posts (a markdown table kept OUTSIDE this public repo) into Job, DRAFT.
// Both are re-runnable: a company is known by its board (ats + board name, the table's unique key), a job by its source line
// ("Source ref: …") kept in its description. What already exists is left exactly as it is (Saniha may have edited it).
// Neither ever publishes anything: a job goes public only when Saniha adds a closing date and presses Publish.
import type { PrismaClient } from "@prisma/client";
import { careersUrl, starterNote, type StarterCompany } from "./radar-starter-list.mts";

export type LoadResult = { added: string[]; existing: string[] };

export async function loadStarter(db: PrismaClient, list: StarterCompany[], write: boolean): Promise<LoadResult> {
  const out: LoadResult = { added: [], existing: [] };
  const keys = new Set<string>();
  for (const s of list) {
    const key = `${s.ats}:${s.token}`;
    if (keys.has(key)) throw new Error(`the starter list names the board ${key} twice`);
    keys.add(key);
    const found = await db.company.findUnique({ where: { ats_boardToken: { ats: s.ats, boardToken: s.token } }, select: { id: true } });
    if (found) { out.existing.push(s.name); continue; }
    if (write) {
      await db.company.create({
        data: { name: s.name, careersUrl: careersUrl(s.ats, s.token), ats: s.ats, boardToken: s.token, country: s.country, tags: s.tags, status: "PROSPECT", notes: starterNote(s.ats, s.token) },
      });
    }
    out.added.push(s.name);
  }
  return out;
}

export type JobRow = { n: number; title: string; employer: string; location: string; requirements: string; howToApply: string; posted: string };

/** The jobs table of the handoff file: | # | Job title | Employer | Location / work mode | Key requirements | How to apply | Posted |. */
export function parseJobsMarkdown(md: string): JobRow[] {
  const rows: JobRow[] = [];
  for (const line of md.split(/\r?\n/)) {
    const m = line.match(/^\|\s*(\d+)\s*\|(.*)\|\s*$/);
    if (!m) continue;
    const cells = m[2].split("|").map((x) => x.trim());
    if (cells.length !== 6) throw new Error(`job row ${m[1]}: expected 7 columns, found ${cells.length + 1}`);
    const [title, employer, location, requirements, howToApply, posted] = cells;
    if (!title || !employer || !location) throw new Error(`job row ${m[1]}: title, employer and location are needed`);
    rows.push({ n: Number(m[1]), title, employer, location, requirements, howToApply, posted });
  }
  const nums = rows.map((r) => r.n);
  if (new Set(nums).size !== nums.length) throw new Error("the jobs table numbers a row twice");
  return rows;
}

/** The site's work modes (Job.workMode): Remote, Hybrid or On-site, read from the post's own location words. */
export function workModeOf(location: string): string {
  if (/\bhybrid\b/i.test(location)) return "Hybrid";
  if (/\bremote\b/i.test(location)) return "Remote";
  return "On-site";
}

export const sourceRef = (sourceTag: string, n: number) => `Source ref: ${sourceTag} #${n}`;

/** true when the description holds exactly this row's source-ref LINE — "… #1" must never match "… #10" or "… #11" (RR-436 fix) */
export const hasSourceRefLine = (description: string, sourceTag: string, n: number) => description.split(/\r?\n/).some((l) => l.trim() === sourceRef(sourceTag, n));

export function draftDescription(r: JobRow, sourceTag: string): string {
  return [
    `Key requirements (from the post): ${r.requirements}`,
    `How to apply (from the post): ${r.howToApply}`,
    `Posted (approx.): ${r.posted}`,
    "",
    "BEFORE PUBLISHING, Saniha confirms: is it still open? Its closing date? May the employer be named?",
    sourceRef(sourceTag, r.n),
  ].join("\n");
}

export async function loadDraftJobs(db: PrismaClient, rows: JobRow[], sourceTag: string, write: boolean): Promise<LoadResult> {
  const out: LoadResult = { added: [], existing: [] };
  for (const r of rows) {
    const ref = sourceRef(sourceTag, r.n);
    const found = await db.job.findFirst({ where: { description: { contains: ref } }, select: { id: true } });
    if (found) { out.existing.push(`#${r.n} ${r.title}`); continue; }
    if (write) {
      await db.job.create({
        data: { status: "DRAFT", title: r.title.slice(0, 200), employer: r.employer.slice(0, 200), location: r.location.slice(0, 200), workMode: workModeOf(r.location), description: draftDescription(r, sourceTag), closingDate: null },
      });
    }
    out.added.push(`#${r.n} ${r.title}`);
  }
  return out;
}
