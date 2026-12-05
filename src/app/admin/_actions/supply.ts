"use server";
// RR-433 · staff actions on workers. Each starts with requireAdmin() (scripts/gates/admin-auth-gate.mts). "Remove" deletes the
// person's data completely: an application with its CV (ON DELETE CASCADE, as before), or the worker row. Nothing is sent.
import type { WorkerStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { APPLY, CATEGORIES } from "@/lib/forms-text";
import { prisma } from "@/lib/prisma";
import { addManualWorker, parseWorkerKey } from "@/lib/supply/workers";
import { WORKER_STATUSES } from "@/lib/supply/text";

const s = (f: FormData, k: string, max = 2000) => String(f.get(k) ?? "").trim().slice(0, max);
const go = (path: string, msg: string): never => redirect(`${path}?msg=${encodeURIComponent(msg)}`);

export async function updateWorker(formData: FormData) {
  await requireAdmin();
  const key = s(formData, "key", 50);
  const k = parseWorkerKey(key);
  const st = s(formData, "status", 20);
  if (!k || !(WORKER_STATUSES as string[]).includes(st)) go(`/admin/workers/${key}`, "Choose a status.");
  const data = { notes: s(formData, "notes", 20_000) };
  if (k!.kind === "application") await prisma.application.update({ where: { id: k!.id }, data: { ...data, outreach: st as WorkerStatus } });
  else await prisma.worker.update({ where: { id: k!.id }, data: { ...data, status: st as WorkerStatus } });
  revalidatePath("/admin/workers");
  go(`/admin/workers/${key}`, "Saved.");
}

export async function removeWorker(formData: FormData) {
  await requireAdmin();
  const key = s(formData, "key", 50);
  const k = parseWorkerKey(key);
  if (!k) go("/admin/workers", "Not found.");
  if (s(formData, "confirm", 10) !== "yes") go(`/admin/workers/${key}`, "Tick «Yes, remove» first.");
  if (k!.kind === "application") await prisma.application.deleteMany({ where: { id: k!.id } });
  else await prisma.worker.deleteMany({ where: { id: k!.id } });
  revalidatePath("/admin/workers");
  go("/admin/workers", "Removed: the person's data is deleted.");
}

export async function addWorker(formData: FormData) {
  await requireAdmin();
  const name = s(formData, "name", 120);
  const category = s(formData, "category", 60);
  const email = s(formData, "email", 200), phone = s(formData, "phone", 40), link = s(formData, "link", 300);
  if (!name || !(CATEGORIES as readonly string[]).includes(category)) go("/admin/workers", "A name and a category are needed.");
  if (!email && !phone && !link) go("/admin/workers", "Add at least one contact: email, WhatsApp or a link.");
  if (link && !/^https?:\/\//i.test(link)) go("/admin/workers", "The link must start with http:// or https://.");
  const openTo = formData.getAll("openTo").map(String).filter((o) => (APPLY.fields.openTo.options as readonly string[]).includes(o));
  await addManualWorker({ name, country: s(formData, "country", 80), category, experience: s(formData, "experience", 40), openTo, email, phone, link, notes: s(formData, "notes", 5000) });
  revalidatePath("/admin/workers");
  go("/admin/workers", `Added ${name}. Deleted automatically after 6 months.`);
}
