// RR-433 · ADMIN ONLY. The one list of workers (supply) from every source, and the openings (demand) they are matched with.
//   Apply form   = the candidate applications (table Application; "Remove" deletes the application and its CV, as before);
//   Manual       = people Saniha adds by hand (table Worker, source MANUAL);
//   Hacker News  = the monthly "Who wants to be hired?" thread (table Worker, source HACKER_NEWS; src/lib/supply/hn.ts).
// Never imported by a public page (scripts/gates/radar-isolation-gate.mts).
import type { Prisma, WorkerSource, WorkerStatus } from "@prisma/client";
import { jobCountry } from "@/lib/job-country";
import { prisma } from "@/lib/prisma";
import { categoryOf } from "@/lib/radar/category";
import { countryName, openingCountry } from "@/lib/radar/country-name";
import { openWhere } from "@/lib/radar/open";
import type { Demand, Supply } from "./match";
import { SOURCE_LABEL } from "./text";

export const SIX_MONTHS_MS = 183 * 86_400_000;
export const HN_UNCONTACTED_DAYS = 30; // owner, 5 Dec 2026 (UK ICO / GDPR Art. 14): told within one month, or deleted

export type SourceKey = keyof typeof SOURCE_LABEL; // APPLY | MANUAL | HACKER_NEWS

export type WorkerRow = Supply & {
  kind: "application" | "worker";
  id: string;
  name: string;
  source: SourceKey;
  experience: string;
  email: string | null;
  phone: string | null;
  link: string | null;
  status: WorkerStatus;
  notes: string;
  createdAt: Date;
  location: string;
  skills: string[];
  remote: boolean | null;
  hnMonth: string | null;
  postUrl: string | null;
  // RR-434
  contactedAt: Date | null;
  repliedAt: Date | null;
  placedAt: Date | null;
  expiresAt: Date | null;
};

/** key "a_<id>" is an application, "w_<id>" a Worker row */
export const workerKey = (kind: WorkerRow["kind"], id: string) => `${kind === "application" ? "a" : "w"}_${id}`;
export function parseWorkerKey(key: string): { kind: WorkerRow["kind"]; id: string } | null {
  const m = /^(a|w)_([a-z0-9]{10,40})$/i.exec(key);
  return m ? { kind: m[1] === "a" ? "application" : "worker", id: m[2] } : null;
}

const appSelect = { id: true, createdAt: true, fullName: true, phone: true, email: true, location: true, category: true, experience: true, openTo: true, outreach: true, notes: true, contactedAt: true, repliedAt: true, placedAt: true, expiresAt: true } satisfies Prisma.ApplicationSelect;
type AppPick = Prisma.ApplicationGetPayload<{ select: typeof appSelect }>;
type WorkerPick = Prisma.WorkerGetPayload<object>;

function fromApplication(a: AppPick): WorkerRow {
  return {
    key: workerKey("application", a.id), kind: "application", id: a.id, name: a.fullName, source: "APPLY", country: countryName(jobCountry(a.location)), category: a.category,
    experience: `${a.experience} years`, openTo: a.openTo, email: a.email, phone: a.phone, link: null, status: a.outreach, notes: a.notes, createdAt: a.createdAt,
    location: a.location, skills: [], remote: null, hnMonth: null, postUrl: null,
    contactedAt: a.contactedAt, repliedAt: a.repliedAt, placedAt: a.placedAt, expiresAt: a.expiresAt,
  };
}
function fromWorker(w: WorkerPick): WorkerRow {
  return {
    key: workerKey("worker", w.id), kind: "worker", id: w.id, name: w.name, source: w.source, country: w.country ?? "", category: w.category,
    experience: w.experience ?? "", openTo: w.openTo, email: w.contactEmail, phone: w.contactPhone, link: w.contactLink ?? w.postUrl, status: w.status, notes: w.notes,
    createdAt: w.createdAt, location: w.location ?? "", skills: w.skills, remote: w.remote, hnMonth: w.hnMonth, postUrl: w.postUrl,
    contactedAt: w.contactedAt, repliedAt: w.repliedAt, placedAt: w.placedAt, expiresAt: w.expiresAt,
  };
}

export async function listWorkers(): Promise<WorkerRow[]> {
  const [apps, workers] = await Promise.all([
    prisma.application.findMany({ select: appSelect, orderBy: { createdAt: "desc" }, take: 5000 }),
    prisma.worker.findMany({ orderBy: { createdAt: "desc" }, take: 5000 }),
  ]);
  return [...apps.map(fromApplication), ...workers.map(fromWorker)].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export async function getWorker(key: string): Promise<WorkerRow | null> {
  const k = parseWorkerKey(key);
  if (!k) return null;
  if (k.kind === "application") {
    const a = await prisma.application.findUnique({ where: { id: k.id }, select: appSelect });
    return a ? fromApplication(a) : null;
  }
  const w = await prisma.worker.findUnique({ where: { id: k.id } });
  return w ? fromWorker(w) : null;
}

/** every open opening on the radar (boards and manual leads) and every published, unexpired Zesty job */
export async function listDemand(now = new Date()): Promise<Demand[]> {
  const startOfToday = new Date(now);
  startOfToday.setUTCHours(0, 0, 0, 0);
  const [openings, jobs] = await Promise.all([
    prisma.opening.findMany({ where: { ...openWhere(now), company: { active: true } }, select: { id: true, title: true, url: true, location: true, country: true, remote: true, firstSeenAt: true, company: { select: { name: true, country: true } } }, orderBy: { firstSeenAt: "desc" } }),
    prisma.job.findMany({ where: { status: "PUBLISHED", closingDate: { gte: startOfToday } }, select: { id: true, title: true, employer: true, location: true, workMode: true, publishedAt: true, createdAt: true } }),
  ]);
  return [
    ...jobs.map((j): Demand => ({ key: `job_${j.id}`, kind: "job", title: j.title, company: j.employer, location: j.location, country: countryName(jobCountry(j.location)), category: categoryOf(j.title), remote: j.workMode === "Remote", url: null, firstSeenAt: j.publishedAt ?? j.createdAt })),
    ...openings.map((o): Demand => {
      const country = openingCountry({ country: o.country, location: o.location, remote: o.remote, companyCountry: o.company.country });
      return { key: `opening_${o.id}`, kind: "opening", title: o.title, company: o.company.name, location: o.location ?? (o.remote ? "Remote" : country), country, category: categoryOf(o.title), remote: o.remote, url: o.url, firstSeenAt: o.firstSeenAt };
    }),
  ];
}

export type NewManualWorker = { name: string; country: string; category: string; experience: string; openTo: string[]; email: string; phone: string; link: string; notes: string };

export async function addManualWorker(w: NewManualWorker, now = new Date()) {
  return prisma.worker.create({
    data: {
      source: "MANUAL" satisfies WorkerSource, name: w.name, country: countryName(w.country) || null, category: w.category, experience: w.experience || null, openTo: w.openTo,
      contactEmail: w.email || null, contactPhone: w.phone || null, contactLink: w.link || null, notes: w.notes, createdAt: now, expiresAt: new Date(now.getTime() + SIX_MONTHS_MS),
    },
  });
}
