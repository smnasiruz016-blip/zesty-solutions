// RR-434 · ADMIN ONLY · the database side of "Import workers". checkImport() only READS (the preview: nothing is saved before
// "Import"); saveImport() sorts the rows again against the list as it is at that moment and saves only the new ones, as Manual
// workers that are deleted after 6 months. A row whose email or phone number is already in the list (Worker or Apply form), or
// in an earlier row of the same file, is never added twice. The bulk CV upload saves each CV privately with its worker.
// Gate: tests/db/import.test.mts (proven RED once by scripts/proof/gate-sabotage.mts).
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { safeName } from "@/lib/intake/files";
import { readUpload } from "@/lib/intake/uploads";
import { countryName } from "@/lib/radar/country-name";
import { normEmail, normPhone, sortRows, type Draft, type Ready, type Sorted } from "./import";
import { SIX_MONTHS_MS } from "./workers";

/** every email and phone number already in the list (workers of every source, and the Apply form) */
export async function existingContacts(): Promise<{ emails: Set<string>; phones: Set<string> }> {
  const [w, a] = await Promise.all([
    prisma.worker.findMany({ select: { contactEmail: true, contactPhone: true } }),
    prisma.application.findMany({ select: { email: true, phone: true } }),
  ]);
  const emails = new Set<string>(), phones = new Set<string>();
  for (const x of [...w.map((r) => [r.contactEmail, r.contactPhone]), ...a.map((r) => [r.email, r.phone])]) {
    if (x[0]) emails.add(normEmail(x[0]));
    const p = x[1] ? normPhone(x[1]) : "";
    if (p.length >= 7) phones.add(p);
  }
  return { emails, phones };
}

/** the preview: reads only */
export async function checkImport(drafts: Draft[]): Promise<Sorted[]> {
  return sortRows(drafts, await existingContacts());
}

const workerData = (r: Ready, now: Date): Prisma.WorkerCreateInput => ({
  source: "MANUAL", name: r.name, location: r.location || null, country: countryName(r.country) || null, category: r.category, skills: r.skills,
  experience: r.experience || null, openTo: r.openTo, contactEmail: r.email || null, contactPhone: r.phone || null, notes: r.notes,
  createdAt: now, expiresAt: new Date(now.getTime() + SIX_MONTHS_MS),
});

export type SaveResult = { added: number; duplicates: number; problems: number };

/** "Import": the rows are sorted again now; only the new ones are saved */
export async function saveImport(drafts: Draft[], now = new Date()): Promise<SaveResult> {
  const sorted = sortRows(drafts, await existingContacts());
  const fresh = sorted.filter((s): s is Extract<Sorted, { kind: "new" }> => s.kind === "new");
  if (fresh.length) await prisma.worker.createMany({ data: fresh.map((s) => workerData(s.ready, now) as Prisma.WorkerCreateManyInput) });
  return { added: fresh.length, duplicates: sorted.filter((s) => s.kind === "duplicate").length, problems: sorted.filter((s) => s.kind === "problem").length };
}

/** bulk CV upload: one checked draft per uploaded CV; each new one is saved WITH its CV file (private, like the Apply form's) */
export async function saveCvWorkers(items: { uploadKey: string; draft: Draft }[], now = new Date()): Promise<SaveResult & { fileErrors: number }> {
  const sorted = sortRows(items.map((i) => i.draft), await existingContacts());
  let added = 0, fileErrors = 0;
  for (let i = 0; i < sorted.length; i++) {
    const s = sorted[i];
    if (s.kind !== "new") continue;
    const file = await readUpload(items[i].uploadKey, "cv");
    if (!file.ok) { fileErrors++; continue; }
    await prisma.$transaction([
      prisma.worker.create({ data: { ...workerData(s.ready, now), cvFile: { create: { kind: file.kind, name: safeName(file.name, file.kind), size: file.data.length, data: file.data } } } }),
      prisma.pendingUpload.delete({ where: { id: file.id } }),
    ]);
    added++;
  }
  return { added, fileErrors, duplicates: sorted.filter((s) => s.kind === "duplicate").length, problems: sorted.filter((s) => s.kind === "problem").length };
}
