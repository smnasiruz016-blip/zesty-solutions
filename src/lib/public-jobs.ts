// The ONLY source of jobs for the public site (spec §5): jobs the employer confirmed AND staff published, whose closing date has
// not passed. Radar openings never reach the public site — this file reads the Job table only, and
// scripts/gates/radar-isolation-gate.mts fails the build if a public page reads the radar.
import { prisma } from "@/lib/prisma";

export type PublicJob = { id: string; title: string; employer: string; location: string; workMode: string; skills: string[]; closingDate: Date };

export async function getPublicJobs(filter: { q?: string; country?: string } = {}): Promise<PublicJob[] | null> {
  if (!process.env.DATABASE_URL) return null; // no database configured (e.g. a preview without one): the page shows its samples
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
    return rows
      .filter((r): r is typeof r & { closingDate: Date } => r.closingDate !== null)
      .filter((r) => !q || `${r.title} ${r.location} ${r.skills.join(" ")}`.toLowerCase().includes(q))
      .filter((r) => !country || country === "All countries" || (country === "Pakistan" ? /pakistan/i.test(r.location) : country === "Abroad" ? !/pakistan/i.test(r.location) : true));
  } catch {
    return null; // never break the public page on a database problem
  }
}
