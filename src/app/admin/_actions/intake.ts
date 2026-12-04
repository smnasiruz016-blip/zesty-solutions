"use server";
// RR-432 · staff actions on applications and employer requests. Each one starts with requireAdmin() (checked by
// scripts/gates/admin-auth-gate.mts). Deleting an application deletes its CV in the same statement (ON DELETE CASCADE).
import type { PipelineStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { STATUSES } from "@/lib/forms-text";
import { prisma } from "@/lib/prisma";

const s = (f: FormData, k: string, max = 20_000) => String(f.get(k) ?? "").trim().slice(0, max);
const status = (f: FormData): PipelineStatus | null => { const v = s(f, "status", 20); return (STATUSES as readonly string[]).includes(v) ? (v as PipelineStatus) : null; };
const go = (path: string, msg: string): never => redirect(`${path}?msg=${encodeURIComponent(msg)}`);

export async function updateApplication(formData: FormData) {
  await requireAdmin();
  const id = s(formData, "id", 40);
  const st = status(formData);
  if (!st) go(`/admin/applications/${id}`, "Choose a status.");
  await prisma.application.update({ where: { id }, data: { status: st!, notes: s(formData, "notes") } });
  revalidatePath("/admin/applications");
  go(`/admin/applications/${id}`, "Saved.");
}

export async function deleteApplication(formData: FormData) {
  await requireAdmin();
  const id = s(formData, "id", 40);
  if (s(formData, "confirm", 10) !== "yes") go(`/admin/applications/${id}`, "Tick «Yes, delete» first.");
  await prisma.application.deleteMany({ where: { id } });
  revalidatePath("/admin/applications");
  go("/admin/applications", "The application and its CV are deleted.");
}

export async function updateRequest(formData: FormData) {
  await requireAdmin();
  const id = s(formData, "id", 40);
  const st = status(formData);
  if (!st) go(`/admin/requests/${id}`, "Choose a status.");
  await prisma.talentRequest.update({ where: { id }, data: { status: st!, notes: s(formData, "notes"), ...(s(formData, "contacted", 5) === "on" ? { lastContactAt: new Date() } : {}) } });
  revalidatePath("/admin/requests");
  go(`/admin/requests/${id}`, "Saved.");
}

export async function deleteRequest(formData: FormData) {
  await requireAdmin();
  const id = s(formData, "id", 40);
  if (s(formData, "confirm", 10) !== "yes") go(`/admin/requests/${id}`, "Tick «Yes, delete» first.");
  await prisma.talentRequest.deleteMany({ where: { id } });
  revalidatePath("/admin/requests");
  go("/admin/requests", "The request and its file are deleted.");
}
