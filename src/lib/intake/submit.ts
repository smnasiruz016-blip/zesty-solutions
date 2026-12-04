// RR-432 · the two forms, checked on the server. Order matters and is tested (tests/db/intake.test.mts):
//   1. the honeypot: a filled hidden field means a bot — answer as if it worked, store NOTHING;
//   2. the required consent: without it the form is refused and NOTHING is stored (the uploaded file is not touched either);
//   3. every field against the Content Pack's choices; 4. the file, by its CONTENT;
//   5. one transaction: the application/request, its file, and the removal of the pending upload.
import { z } from "zod";
import { hashToken, newToken } from "@/lib/auth/tokens";
import { prisma } from "@/lib/prisma";
import { getPublicJob } from "@/lib/public-jobs";
import { APPLY, CATEGORIES, CURRENCIES, REQUEST } from "@/lib/forms-text";
import { safeName } from "./files";
import { readUpload } from "./uploads";

export type Outcome = { ok: true; manageToken: string | null } | { ok: false; status: number; error: string; field?: string };

const text = (max: number) => z.string().trim().min(1).max(max);
const optional = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : undefined));
const phone = z.string().trim().max(40).refine((v) => { const d = v.replace(/\D/g, "").length; return d >= 7 && d <= 15; });
const email = z.string().trim().max(200).regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/);
const oneOf = <T extends readonly string[]>(list: T) => z.string().refine((v) => (list as readonly string[]).includes(v));

const ApplicationInput = z.object({
  fullName: text(120),
  phone,
  email: z.union([email, z.literal("")]).optional().transform((v) => (v ? v : undefined)),
  location: text(160),
  category: oneOf(CATEGORIES),
  experience: oneOf(APPLY.fields.experience.options),
  openTo: z.array(oneOf(APPLY.fields.openTo.options)).min(1).max(3),
  expectedSalary: optional(120),
  talentPool: z.boolean().default(false),
  readFromCv: z.boolean().default(false),
  jobId: z.string().max(40).optional(),
  uploadKey: z.string().min(1).max(100),
});

const RequestInput = z.object({
  companyName: text(160),
  contactName: text(120),
  workEmail: email,
  phone,
  companyCountry: text(80),
  roles: text(300),
  category: oneOf(CATEGORIES),
  headcount: oneOf(REQUEST.fields.headcount.options),
  workType: oneOf(REQUEST.fields.workType.options),
  jobLocation: optional(160),
  startDate: z.union([oneOf(REQUEST.fields.startDate.options), z.literal("")]).optional().transform((v) => (v ? v : undefined)),
  budget: optional(120),
  budgetCurrency: z.union([oneOf(CURRENCIES), z.literal("")]).optional().transform((v) => (v ? v : undefined)),
  jobDescription: optional(8000),
  heardFrom: z.union([oneOf(REQUEST.fields.heardFrom.options), z.literal("")]).optional().transform((v) => (v ? v : undefined)),
  uploadKey: z.string().max(100).optional().transform((v) => (v ? v : undefined)),
});

const isBot = (b: Record<string, unknown>) => typeof b.website === "string" && b.website.trim() !== "";
const firstField = (e: z.ZodError) => String(e.issues[0]?.path?.[0] ?? "");
const ON_SITE = new Set(["On-site in Pakistan", "On-site abroad"]);

/** + 6 months, or + 12 months with the talent pool (privacy notice: "Applications: 6 months. If you join our talent pool: 12 months.") */
export function expiryFor(createdAt: Date, talentPool: boolean): Date {
  const d = new Date(createdAt);
  d.setUTCMonth(d.getUTCMonth() + (talentPool ? 12 : 6));
  return d;
}

export async function submitApplication(body: Record<string, unknown>, now = new Date()): Promise<Outcome> {
  if (isBot(body)) return { ok: true, manageToken: null };
  if (body.consentKeep !== true) return { ok: false, status: 400, field: "consentKeep", error: "Please tick the box to agree that we keep your CV for 6 months. We cannot accept your application without it." };
  const parsed = ApplicationInput.safeParse(body);
  if (!parsed.success) return { ok: false, status: 400, field: firstField(parsed.error), error: "Please check the highlighted field." };
  const a = parsed.data;
  const file = await readUpload(a.uploadKey, "cv");
  if (!file.ok) return { ok: false, status: file.status, field: "cv", error: file.error };
  const job = a.jobId ? await getPublicJob(a.jobId) : null;
  const token = newToken();
  await prisma.$transaction([
    prisma.application.create({
      data: {
        createdAt: now, expiresAt: expiryFor(now, a.talentPool), fullName: a.fullName, phone: a.phone, email: a.email, location: a.location,
        category: a.category, experience: a.experience, openTo: a.openTo, expectedSalary: a.expectedSalary, consentKeep: true,
        talentPool: a.talentPool, readFromCv: a.readFromCv, jobId: job?.id ?? null, jobTitle: job?.title ?? null, manageTokenHash: hashToken(token),
        file: { create: { kind: file.kind, name: safeName(file.name, file.kind), size: file.data.length, data: file.data } },
      },
    }),
    prisma.pendingUpload.delete({ where: { id: file.id } }),
  ]);
  return { ok: true, manageToken: token };
}

export async function submitRequest(body: Record<string, unknown>, now = new Date()): Promise<Outcome> {
  if (isBot(body)) return { ok: true, manageToken: null };
  if (body.consent !== true) return { ok: false, status: 400, field: "consent", error: "Please tick the box to agree that we may use these details to answer your hiring request." };
  const parsed = RequestInput.safeParse(body);
  if (!parsed.success) return { ok: false, status: 400, field: firstField(parsed.error), error: "Please check the highlighted field." };
  const r = parsed.data;
  if (ON_SITE.has(r.workType) && !r.jobLocation) return { ok: false, status: 400, field: "jobLocation", error: "Please check the highlighted field." };
  const file = r.uploadKey ? await readUpload(r.uploadKey, "jd") : null;
  if (file && !file.ok) return { ok: false, status: file.status, field: "jdFile", error: file.error };
  await prisma.$transaction([
    prisma.talentRequest.create({
      data: {
        createdAt: now, lastContactAt: now, companyName: r.companyName, contactName: r.contactName, workEmail: r.workEmail, phone: r.phone,
        companyCountry: r.companyCountry, roles: r.roles, category: r.category, headcount: r.headcount, workType: r.workType,
        jobLocation: ON_SITE.has(r.workType) ? r.jobLocation : null, startDate: r.startDate, budget: r.budget,
        budgetCurrency: r.budget ? r.budgetCurrency : null, jobDescription: r.jobDescription, heardFrom: r.heardFrom, consent: true,
        ...(file?.ok ? { file: { create: { kind: file.kind, name: safeName(file.name, file.kind), size: file.data.length, data: file.data } } } : {}),
      },
    }),
    ...(file?.ok ? [prisma.pendingUpload.delete({ where: { id: file.id } })] : []),
  ]);
  return { ok: true, manageToken: null };
}
