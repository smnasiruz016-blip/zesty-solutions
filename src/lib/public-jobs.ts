// The ONLY source of jobs for the public site (spec §5): jobs the employer confirmed AND staff published, whose closing date has
// not passed. Radar openings never reach the public site — this file reads the Job table only, and
// scripts/gates/radar-isolation-gate.mts fails the build if a public page reads the radar.
import { prisma } from "@/lib/prisma";

export type PublicJob = { id: string; title: string; employer: string; location: string; workMode: string; skills: string[]; closingDate: Date };

/** Where the page's jobs came from: the database, no database configured, or a database error (the page then shows its samples). */
export type JobsSource = "db" | "none" | "error";

export async function getPublicJobs(filter: { q?: string; country?: string } = {}): Promise<PublicJob[] | null> {
  return (await readPublicJobs(filter)).jobs;
}

export async function readPublicJobs(filter: { q?: string; country?: string } = {}): Promise<{ jobs: PublicJob[] | null; source: JobsSource }> {
  if (!process.env.DATABASE_URL) return { jobs: null, source: "none" }; // no database configured (e.g. a build without one): the page shows its samples
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);
  try {
    const rows = await prisma.job.findMany({
      where: { status: "PUBLISHED", closingDate: { gte: startOfToday } },
      orderBy: { publishedAt: "desc" },
      take: 60,
      select: { id: true, title: true, employer: true, location: true, workMode: true, skills: true, closingDate: true },
    });
    const q = filter.q?.trim().toLowerCase();
    const country = filter.country;
    const jobs = rows
      .filter((r): r is typeof r & { closingDate: Date } => r.closingDate !== null)
      .filter((r) => !q || `${r.title} ${r.location} ${r.skills.join(" ")}`.toLowerCase().includes(q))
      .filter((r) => !country || country === "All countries" || (country === "Pakistan" ? /pakistan/i.test(r.location) : country === "Abroad" ? !/pakistan/i.test(r.location) : true));
    return { jobs, source: "db" };
  } catch (e) {
    // never break the public page on a database problem. Log the error NAME and Prisma CODE only: the message can carry the host.
    console.error(`public-jobs: database read failed (${(e as { name?: string }).name ?? "Error"} ${(e as { code?: string; errorCode?: string }).code ?? (e as { errorCode?: string }).errorCode ?? ""})`);
    return { jobs: null, source: "error" };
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
