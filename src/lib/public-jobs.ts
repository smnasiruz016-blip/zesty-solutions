// The ONLY source of jobs for the public site (spec §5): jobs the employer confirmed AND staff published, whose closing date has
// not passed. Radar openings never reach the public site — this file reads the Job table only, and
// scripts/gates/radar-isolation-gate.mts fails the build if a public page reads the radar.
import { matchesCountry } from "@/lib/job-country";
import { categoryOf } from "@/lib/radar/category"; // RR-436: the pure title → category rule (no database), for the category chips
import { prisma } from "@/lib/prisma";

export type PublicJob = { id: string; title: string; employer: string; location: string; workMode: string; skills: string[]; closingDate: Date; publishedAt: Date | null; category: string };

/** Where the page's jobs came from: the database, no database configured, or a database error (the page then shows its samples). */
export type JobsSource = "db" | "none" | "error";

export async function getPublicJobs(filter: { q?: string; country?: string; category?: string } = {}): Promise<PublicJob[] | null> {
  return (await readPublicJobs(filter)).jobs;
}

export async function readPublicJobs(filter: { q?: string; country?: string; category?: string } = {}, now = new Date()): Promise<{ jobs: PublicJob[] | null; source: JobsSource }> {
  if (!process.env.DATABASE_URL) return { jobs: null, source: "none" }; // no database configured (e.g. a build without one): the page shows its samples
  const startOfToday = new Date(now);
  startOfToday.setUTCHours(0, 0, 0, 0);
  try {
    const rows = await prisma.job.findMany({
      where: { status: "PUBLISHED", closingDate: { gte: startOfToday } },
      orderBy: { publishedAt: "desc" },
      take: 60,
      select: { id: true, title: true, employer: true, location: true, workMode: true, skills: true, closingDate: true, publishedAt: true },
    });
    const q = filter.q?.trim().toLowerCase();
    const country = filter.country;
    const jobs = rows
      .filter((r): r is typeof r & { closingDate: Date } => r.closingDate !== null)
      .map((r) => ({ ...r, category: categoryOf(r.title) }))
      .filter((r) => !q || `${r.title} ${r.location} ${r.skills.join(" ")}`.toLowerCase().includes(q))
      .filter((r) => matchesCountry(r.location, country)) // RR-432a: any country that has jobs (src/lib/job-country.ts)
      .filter((r) => !filter.category || r.category === filter.category); // RR-436: the category chips
    return { jobs, source: "db" };
  } catch (e) {
    // never break the public page on a database problem. Log the error NAME and Prisma CODE only: the message can carry the host.
    console.error(`public-jobs: database read failed (${(e as { name?: string }).name ?? "Error"} ${(e as { code?: string; errorCode?: string }).code ?? (e as { errorCode?: string }).errorCode ?? ""})`);
    return { jobs: null, source: "error" };
  }
}

/** RR-433 · the home page's "X open jobs": every published Zesty job whose closing date has not passed (exact, never capped). */
export async function countPublicJobs(now = new Date()): Promise<number> {
  if (!process.env.DATABASE_URL) return 0;
  const startOfToday = new Date(now);
  startOfToday.setUTCHours(0, 0, 0, 0);
  try {
    return await prisma.job.count({ where: { status: "PUBLISHED", closingDate: { gte: startOfToday } } });
  } catch {
    return 0;
  }
}

/** RR-433 · the sitemap's job entries: the same published, not-yet-closed jobs, so an expired job leaves the sitemap too. */
export async function publicJobIdsForSitemap(now = new Date()): Promise<{ id: string; updatedAt: Date }[]> {
  if (!process.env.DATABASE_URL) return [];
  const startOfToday = new Date(now);
  startOfToday.setUTCHours(0, 0, 0, 0);
  try {
    return await prisma.job.findMany({ where: { status: "PUBLISHED", closingDate: { gte: startOfToday } }, select: { id: true, updatedAt: true }, take: 1000 });
  } catch {
    return [];
  }
}

/** RR-432 · one published, not-yet-closed job, for the candidate form ("Apply" from a job card); null when it is not public. */
export async function getPublicJob(id: string): Promise<{ id: string; title: string; employer: string; location: string } | null> {
  if (!process.env.DATABASE_URL || !/^[a-z0-9]{10,40}$/i.test(id)) return null;
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);
  return prisma.job.findFirst({
    where: { id, status: "PUBLISHED", closingDate: { gte: startOfToday } },
    select: { id: true, title: true, employer: true, location: true },
  });
}

/** RR-436 · one published, not-yet-closed job for its public page (/jobs/[id]); null when it is not public. */
export async function getPublicJobPage(id: string): Promise<(PublicJob & { description: string }) | null> {
  if (!process.env.DATABASE_URL || !/^[a-z0-9]{10,40}$/i.test(id)) return null;
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);
  const r = await prisma.job.findFirst({
    where: { id, status: "PUBLISHED", closingDate: { gte: startOfToday } },
    select: { id: true, title: true, employer: true, location: true, workMode: true, skills: true, closingDate: true, publishedAt: true, description: true },
  });
  if (!r || !r.closingDate) return null;
  return { ...r, closingDate: r.closingDate, category: categoryOf(r.title) };
}
